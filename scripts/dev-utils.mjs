#!/usr/bin/env node
import { spawn } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';

const [command, ...args] = process.argv.slice(2);

function probePort(port, host) {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host });
    const finish = (inUse) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(inUse);
    };
    socket.setTimeout(500);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
  });
}

async function isPortInUse(port) {
  const results = await Promise.all([probePort(port, '127.0.0.1'), probePort(port, '::1')]);
  return results.some(Boolean);
}

async function checkPorts(ports) {
  let busy = false;
  for (const port of ports) {
    if (await isPortInUse(port)) {
      console.error(`ERROR: Port ${port} is already in use. Stop that process and try again.`);
      busy = true;
    }
  }
  if (busy) process.exit(1);
}

function requestStatus(url) {
  return new Promise((resolve) => {
    const request = http.get(url, (response) => {
      response.resume();
      resolve(response.statusCode ?? 0);
    });
    request.setTimeout(1000, () => {
      request.destroy();
      resolve(0);
    });
    request.on('error', () => resolve(0));
  });
}

async function isUrlReady(url) {
  const status = await requestStatus(url);
  return status > 0 && status < 500;
}

async function waitForUrl(url, timeoutSeconds) {
  const deadline = Date.now() + timeoutSeconds * 1000;
  while (Date.now() < deadline) {
    if (await isUrlReady(url)) return;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  console.error(`ERROR: Timed out waiting for ${url}`);
  process.exit(1);
}

function openBrowser(url) {
  if (process.env.SARAL_NO_BROWSER === '1') {
    console.log(`Browser launch skipped (SARAL_NO_BROWSER=1): ${url}`);
    return;
  }

  let commandName;
  let commandArgs;
  if (process.platform === 'win32') {
    commandName = 'cmd.exe';
    commandArgs = ['/c', 'start', '', url];
  } else if (process.platform === 'darwin') {
    commandName = 'open';
    commandArgs = [url];
  } else {
    commandName = 'xdg-open';
    commandArgs = [url];
  }

  const child = spawn(commandName, commandArgs, { detached: true, stdio: 'ignore', windowsHide: true });
  child.on('error', () => {
    console.error(`Could not open a browser automatically. Open ${url} manually.`);
  });
  child.unref();
  console.log(`Opening ${url} in your browser...`);
}

const commands = {
  'check-ports': () => checkPorts(args.map(Number)),
  'probe-url': async () => process.exit((await isUrlReady(args[0])) ? 0 : 1),
  'wait-for-url': () => waitForUrl(args[0], Number(args[1] ?? 60)),
  'open-browser': () => openBrowser(args[0])
};

if (!commands[command]) {
  console.error('Usage: node scripts/dev-utils.mjs <check-ports|probe-url|wait-for-url|open-browser> [args]');
  process.exit(2);
}

await commands[command]();
