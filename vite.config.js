import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { transform as esbuildTransform } from 'esbuild';
import createOrderHandler from './api/create-order.js';
import verifyPaymentHandler from './api/verify-payment.js';
import webhookHandler from './api/razorpay-webhook.js';
import sendWelcomeEmailHandler from './api/send-welcome-email.js';
import submitReviewHandler from './api/submit-review.js';
import downloadHandler from './api/download.js';

const STATIC_ASSETS = [
  'supabase-config.js',
  'supabase-client.js',
  'content-moderation.js',
  'analytics.js',
  'store-bridge.js',
  'bag-view.js',
  'custom-studio-view.js',
  'profile-view.js',
  'orders-view.js',
  'pdp-view.js',
  'dpdp-privacy.js',
  'wishlist-view.js',
  'auth-modals.js',
  'app.js',
  'styles.css',
  'tokens.css',
  'tailwind.min.css',
  'vistara-krafts-logo.jpg',
  'robots.txt',
  'sitemap.xml',
  'llms.txt',
  'llms-full.txt',
  'privacy.html',
  'terms.html',
  'about.html',
  'editorial-policy.html',
  'shipping-delivery.html',
  'returns-cancellations.html',
  '404.html'
];

function apiMiddlewarePlugin() {
  return {
    name: 'vistara-api-middleware',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url.split('?')[0];
        if (!url.startsWith('/api/')) {
          if (url.endsWith('.html') || url.endsWith('.js') || url.endsWith('.css') || url === '/' || url === '') {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
          }
          return next();
        }

        let body = '';
        req.on('data', chunk => {
          body += chunk;
        });

        req.on('end', async () => {
          req.rawBody = body;
          try {
            req.body = body ? JSON.parse(body) : {};
          } catch (_e) {
            req.body = body;
          }

          res.status = function (code) {
            res.statusCode = code;
            return res;
          };

          res.json = function (data) {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(data));
          };

          try {
            if (url === '/api/create-order') {
              await createOrderHandler(req, res);
            } else if (url === '/api/verify-payment') {
              await verifyPaymentHandler(req, res);
            } else if (url === '/api/razorpay-webhook') {
              await webhookHandler(req, res);
            } else if (url === '/api/send-welcome-email') {
              await sendWelcomeEmailHandler(req, res);
            } else if (url === '/api/submit-review') {
              await submitReviewHandler(req, res);
            } else if (url === '/api/download') {
              const parsedUrl = new URL(req.url, 'http://localhost:3000');
              req.query = Object.fromEntries(parsedUrl.searchParams.entries());
              await downloadHandler(req, res);
            } else {
              res.status(404).json({ success: false, error: 'Endpoint not found' });
            }
          } catch (err) {
            res.status(500).json({ success: false, error: err.message });
          }
        });
      });
    }
  };
}

export default defineConfig({
  server: {
    headers: {
      'Cache-Control': 'no-cache, no-store, must-revalidate'
    }
  },
  preview: {
    headers: {
      'Cache-Control': 'no-cache, no-store, must-revalidate'
    }
  },
  envPrefix: ['VITE_', 'SUPABASE_'],
  resolve: {
    alias: {
      '@': path.resolve(process.cwd(), '.')
    }
  },
  plugins: [
    react(),
    apiMiddlewarePlugin(),
    {
      name: 'copy-vistara-static-runtime',
      async closeBundle() {
        const outDir = path.resolve(process.cwd(), 'dist');
        if (!fs.existsSync(outDir)) {
          fs.mkdirSync(outDir, { recursive: true });
        }
        for (const file of STATIC_ASSETS) {
          const src = path.resolve(process.cwd(), file);
          const dest = path.resolve(outDir, file);
          if (!fs.existsSync(src)) continue;
          if (file.endsWith('.js') || file.endsWith('.css')) {
            try {
              const code = fs.readFileSync(src, 'utf8');
              const minified = await esbuildTransform(code, {
                loader: file.endsWith('.css') ? 'css' : 'js',
                minify: true,
                legalComments: 'none',
                target: 'es2020'
              });
              fs.writeFileSync(dest, minified.code);
              continue;
            } catch (_e) {}
          }
          fs.copyFileSync(src, dest);
        }
      }
    }
  ]
});
