import { execFileSync } from 'node:child_process';
import scenarios from './scenarios.mjs';
const run = (...args) => {
  const result = execFileSync('npx', ['--yes', '--package', '@playwright/cli', 'playwright-cli', '-s=sticker-regression', ...args], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  console.log(result);
  if (result.includes('### Error')) throw Error('Browser check failed');
  return result;
};
try {
  run('open', 'http://127.0.0.1:3188/');
  run('snapshot');
  const result = run('run-code', scenarios.toString());
  if (!result.includes('PASS: lifecycle')) throw Error('Missing success evidence');
} finally { run('close'); }
