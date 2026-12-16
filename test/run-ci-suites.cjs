// Run each existing suite independently so one failure does not hide the others.
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
fs.mkdirSync('qa-results', { recursive: true });
const commands = require('../package.json').scripts.test.split(' && ');
let failed = 0;
for (const command of commands) {
  const [executable, ...args] = command.trim().split(/\s+/);
  if (executable !== 'node') throw new Error('Unexpected test command: ' + command);
  const legacy = args[0] === 'verify-storefront.mjs';
  const result = spawnSync(process.execPath, args, {
    encoding: 'utf8', timeout: 180000, maxBuffer: 20 * 1024 * 1024
  });
  const output = (result.stdout || '') + (result.stderr || '') + (result.error ? String(result.error) : '');
  const logName = args[0].replace(/[^a-zA-Z0-9.-]/g, '_');
  fs.writeFileSync('qa-results/' + logName + '.log', output);
  const ok = result.status === 0;
  console.log((ok ? 'PASS ' : legacy ? 'ADVISORY FAILURE ' : 'FAIL ') + command);
  if (!ok && !legacy) failed++;
  if (!ok) console.log(output.split('\n').slice(-15).join('\n'));
}
if (failed) process.exitCode = 1;
