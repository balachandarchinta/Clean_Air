import { spawn } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import { extname, join, normalize, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const WORKSPACE = process.cwd();
const CLIENT_DIST = resolve(WORKSPACE, 'client', 'dist');
const SERVER_ENTRY = resolve(WORKSPACE, 'server', 'dist', 'index.js');
const PLAYWRIGHT_BIN = resolve(WORKSPACE, 'node_modules', '@playwright', 'test', 'cli.js');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
};

function findFreePort() {
  return new Promise((resolvePort, rejectPort) => {
    const server = net.createServer();
    server.once('error', rejectPort);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        server.close(() => rejectPort(new Error('Unable to allocate an ephemeral local port.')));
        return;
      }
      const { port } = address;
      server.close((err) => (err ? rejectPort(err) : resolvePort(port)));
    });
  });
}

async function waitForHealth(url, checkExited, timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (checkExited()) {
      throw new Error('Backend server exited before becoming healthy.');
    }
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry until ready
    }
    await delay(250);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

if (!existsSync(SERVER_ENTRY) || !existsSync(join(CLIENT_DIST, 'index.html'))) {
  console.error('Build artifacts missing. Run "npm run build" before "npm run test:e2e".');
  process.exit(1);
}

const backendPort = await findFreePort();
const frontendPort = await findFreePort();

const serverProc = spawn(process.execPath, [SERVER_ENTRY], {
  stdio: 'inherit',
  env: {
    ...process.env,
    NODE_ENV: 'development',
    HOST: '127.0.0.1',
    PORT: String(backendPort),
    CORS_ORIGINS: `http://127.0.0.1:${frontendPort},http://localhost:${frontendPort}`,
  },
});

let backendExited = false;
serverProc.on('exit', (code) => {
  backendExited = true;
  if (code !== null && code !== 0) {
    console.error(`[E2E] Isolated backend process exited unexpectedly (code=${code}).`);
  }
});

let proxiedApiRequests = 0;

const frontendServer = http.createServer((req, res) => {
  const reqUrl = req.url ?? '/';

  if (reqUrl.startsWith('/api/') || reqUrl === '/api') {
    proxiedApiRequests += 1;
    const proxyReq = http.request(
      {
        hostname: '127.0.0.1',
        port: backendPort,
        path: reqUrl,
        method: req.method,
        headers: {
          ...req.headers,
          host: `127.0.0.1:${backendPort}`,
        },
      },
      (proxyRes) => {
        res.writeHead(proxyRes.statusCode ?? 502, proxyRes.headers);
        proxyRes.pipe(res, { end: true });
      }
    );

    proxyReq.on('error', (err) => {
      res.writeHead(502, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: `Proxy error: ${err.message}` }));
    });

    req.pipe(proxyReq, { end: true });
    return;
  }

  const cleanPath = reqUrl.split('?')[0] ?? '/';
  const relPath = cleanPath === '/' ? 'index.html' : cleanPath.replace(/^\/+/, '');
  const safePath = normalize(join(CLIENT_DIST, relPath));
  const targetFile =
    safePath.startsWith(CLIENT_DIST) && existsSync(safePath) && statSync(safePath).isFile()
      ? safePath
      : join(CLIENT_DIST, 'index.html');

  const ext = extname(targetFile);
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream' });
  createReadStream(targetFile).pipe(res);
});

function shutdown() {
  try {
    frontendServer.close();
  } catch {
    // ignore
  }
  try {
    serverProc.kill();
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
  await waitForHealth(`http://127.0.0.1:${backendPort}/api/health`, () => backendExited);

  await new Promise((resolveListen, rejectListen) => {
    frontendServer.once('error', rejectListen);
    frontendServer.listen(frontendPort, '127.0.0.1', () => resolveListen());
  });

  console.log(
    `[E2E] Isolated backend PID ${serverProc.pid} on 127.0.0.1:${backendPort} | frontend on 127.0.0.1:${frontendPort}`
  );

  const pwProc = spawn(process.execPath, [PLAYWRIGHT_BIN, 'test'], {
    stdio: 'inherit',
    env: {
      ...process.env,
      E2E_BASE_URL: `http://127.0.0.1:${frontendPort}`,
    },
  });

  exitCode = await new Promise((resolveExit) => {
    pwProc.on('close', (code) => resolveExit(code ?? 1));
  });

  if (exitCode === 0 && proxiedApiRequests === 0) {
    console.error('[E2E] Expected proxied API requests to isolated backend, but observed 0.');
    exitCode = 1;
  } else {
    console.log(
      `[E2E] Verified ${proxiedApiRequests} /api requests served by isolated backend PID ${serverProc.pid} (port ${backendPort}).`
    );
  }
} finally {
  shutdown();
}

process.exit(exitCode);
