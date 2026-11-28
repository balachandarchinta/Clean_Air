import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

async function waitForUrl(url, timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry until ready
    }
    await delay(300);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

const viteBin = resolve(process.cwd(), 'node_modules', 'vite', 'bin', 'vite.js');
const playwrightBin = resolve(process.cwd(), 'node_modules', '@playwright', 'test', 'cli.js');

const serverProc = spawn(process.execPath, ['server/dist/index.js'], {
  stdio: 'inherit',
  env: { ...process.env, PORT: '4000' },
});

const previewProc = spawn(
  process.execPath,
  [viteBin, 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'],
  {
    cwd: resolve(process.cwd(), 'client'),
    stdio: 'inherit',
  }
);

function shutdown() {
  try {
    serverProc.kill();
  } catch {
    // ignore
  }
  try {
    previewProc.kill();
  } catch {
    // ignore
  }
}

process.on('SIGINT', () => {
  shutdown();
  process.exit(130);
});
process.on('SIGTERM', () => {
  shutdown();
  process.exit(143);
});

let exitCode = 1;
try {
  await waitForUrl('http://127.0.0.1:4000/api/health');
  await waitForUrl('http://127.0.0.1:4173/');

  const pwProc = spawn(process.execPath, [playwrightBin, 'test'], {
    stdio: 'inherit',
  });

  exitCode = await new Promise((resolveExit) => {
    pwProc.on('close', (code) => resolveExit(code ?? 1));
  });
} finally {
  shutdown();
}

process.exit(exitCode);
