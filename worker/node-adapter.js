import { setRuntimeEnv } from '../server/config.js';

let lastSyncedEnv = null;

/**
 * Syncs string bindings/secrets from Cloudflare Worker `env` into `process.env`
 * and `server/config.js` runtimeEnv so legacy Node handlers resolve Worker secrets safely.
 */
export function syncWorkerEnv(env) {
  if (!env || typeof env !== 'object' || env === lastSyncedEnv) return;
  lastSyncedEnv = env;
  setRuntimeEnv(env);

  if (typeof process !== 'undefined' && process.env) {
    for (const [key, value] of Object.entries(env)) {
      if (typeof value === 'string') {
        process.env[key] = value;
      }
    }
  }
}

const DEFAULT_MAX_BODY_BYTES = 128 * 1024; // 128 KB default for JSON/payment/OTP requests

async function readBoundedTextBody(request, maxBytes) {
  const declaredLen = Number(request.headers.get('content-length') || 0);
  if (declaredLen > maxBytes) {
    const err = new Error(`Payload too large (${declaredLen} bytes exceeds ${maxBytes} byte limit).`);
    err.statusCode = 413;
    throw err;
  }

  if (!request.body || typeof request.body.getReader !== 'function') {
    const text = await request.text();
    if (text.length > maxBytes) {
      const err = new Error(`Payload exceeds ${maxBytes} byte limit.`);
      err.statusCode = 413;
      throw err;
    }
    return text;
  }

  const reader = request.body.getReader();
  const chunks = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        try { await reader.cancel(); } catch (_e) {}
        const err = new Error(`Payload exceeds ${maxBytes} byte limit.`);
        err.statusCode = 413;
        throw err;
      }
      chunks.push(value);
    }
  }
  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder('utf-8').decode(merged);
}

/**
 * Invokes a Vercel/Node-style `(req, res)` API handler inside a Web Standard Fetch runtime.
 * Preserves method, query, headers, exact `rawBody` string, status code, response bytes, and errors.
 */
export async function invokeNodeHandler(handler, request, env = {}, ctx = undefined, options = {}) {
  syncWorkerEnv(env);

  const url = new URL(request.url);
  const method = String(request.method || 'GET').toUpperCase();

  const headers = {};
  for (const [k, v] of request.headers.entries()) {
    headers[k.toLowerCase()] = v;
  }

  const query = Object.fromEntries(url.searchParams.entries());
  if (options.params && typeof options.params === 'object') {
    for (const [k, v] of Object.entries(options.params)) {
      if (v !== undefined) {
        query[k] = String(v);
      }
    }
  }

  let rawBody = '';
  let parsedBody = {};

  if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
    const maxBodyBytes = Number(options.maxBodyBytes || DEFAULT_MAX_BODY_BYTES);
    try {
      rawBody = await readBoundedTextBody(request, maxBodyBytes);
    } catch (sizeErr) {
      return new Response(JSON.stringify({ success: false, error: sizeErr.message || 'Payload Too Large' }), {
        status: sizeErr.statusCode || 413,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'private, no-store, no-cache, must-revalidate, max-age=0'
        }
      });
    }
    const contentType = headers['content-type'] || '';
    if (rawBody) {
      if (contentType.includes('application/json') || rawBody.trim().startsWith('{') || rawBody.trim().startsWith('[')) {
        try {
          parsedBody = JSON.parse(rawBody);
        } catch (_e) {
          // Preserve malformed JSON string so handlers return their exact 400 Malformed JSON error
          parsedBody = rawBody;
        }
      } else {
        parsedBody = rawBody;
      }
    }
  }

  const req = {
    method,
    url: `${url.pathname}${url.search}`,
    headers,
    query,
    rawBody,
    body: parsedBody,
    cf: request.cf,
    ctx
  };

  return await new Promise((resolve, reject) => {
    const responseHeaders = new Headers();
    let settled = false;

    const finalize = (bodyValue = null) => {
      if (settled) return;
      settled = true;
      const finalBody = method === 'HEAD' || res.statusCode === 204 || res.statusCode === 304 ? null : bodyValue;
      resolve(
        new Response(finalBody, {
          status: res.statusCode,
          headers: responseHeaders
        })
      );
    };

    const res = {
      statusCode: 200,
      setHeader(name, value) {
        if (value === undefined || value === null) return this;
        const key = String(name);
        if (key.toLowerCase() === 'set-cookie' && Array.isArray(value)) {
          responseHeaders.delete(key);
          for (const item of value) {
            responseHeaders.append(key, String(item));
          }
          return this;
        }
        responseHeaders.set(key, Array.isArray(value) ? value.join(', ') : String(value));
        return this;
      },
      getHeader(name) {
        return responseHeaders.get(String(name));
      },
      removeHeader(name) {
        responseHeaders.delete(String(name));
        return this;
      },
      status(code) {
        this.statusCode = Number(code) || 200;
        return this;
      },
      json(data) {
        if (!responseHeaders.has('Content-Type')) {
          responseHeaders.set('Content-Type', 'application/json; charset=utf-8');
        }
        finalize(JSON.stringify(data));
        return this;
      },
      send(payload) {
        if (payload === undefined || payload === null) {
          finalize(null);
          return this;
        }
        if (typeof Buffer !== 'undefined' && Buffer.isBuffer(payload)) {
          finalize(new Uint8Array(payload.buffer, payload.byteOffset, payload.byteLength));
          return this;
        }
        if (payload instanceof Uint8Array || payload instanceof ArrayBuffer || (typeof ReadableStream !== 'undefined' && payload instanceof ReadableStream)) {
          finalize(payload);
          return this;
        }
        if (typeof payload === 'object') {
          if (!responseHeaders.has('Content-Type')) {
            responseHeaders.set('Content-Type', 'application/json; charset=utf-8');
          }
          finalize(JSON.stringify(payload));
          return this;
        }
        if (!responseHeaders.has('Content-Type')) {
          responseHeaders.set('Content-Type', 'text/html; charset=utf-8');
        }
        finalize(String(payload));
        return this;
      },
      redirect(statusOrUrl, maybeUrl) {
        if (typeof statusOrUrl === 'number' && maybeUrl) {
          this.statusCode = statusOrUrl;
          responseHeaders.set('Location', String(maybeUrl));
        } else {
          this.statusCode = 302;
          responseHeaders.set('Location', String(statusOrUrl));
        }
        finalize(null);
        return this;
      },
      end(chunk) {
        if (chunk === undefined || chunk === null) {
          finalize(null);
        } else if (typeof Buffer !== 'undefined' && Buffer.isBuffer(chunk)) {
          finalize(new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength));
        } else {
          finalize(chunk);
        }
        return this;
      }
    };

    Promise.resolve(handler(req, res))
      .then(() => {
        if (!settled) {
          finalize(null);
        }
      })
      .catch(reject);
  });
}
