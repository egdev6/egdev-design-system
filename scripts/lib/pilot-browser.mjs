import { spawn } from 'node:child_process';
import { createReadStream, mkdtempSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';

export async function withBuiltDocs(directory, run) {
  const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  const server = createServer((request, response) => {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    const path = resolve(directory, `.${pathname}`);
    if (!path.startsWith(`${directory}${sep}`)) {
      response.writeHead(404).end();
      return;
    }
    const file = createReadStream(path);
    file.once('error', () => response.writeHead(404).end());
    file.once('open', () => {
      response.setHeader('content-type', mime[extname(path)] ?? 'application/octet-stream');
      file.pipe(response);
    });
  });
  await new Promise((ready, reject) => server.once('error', reject).listen(0, '127.0.0.1', ready));
  try {
    await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    server.closeAllConnections();
    await new Promise((done) => server.close(done));
  }
}

// Chrome's local pipe avoids a debug network listener; all browser state is fixture-owned.
export const chromePath = '/usr/bin/google-chrome';

// Cold CI launches need more time before the initial target is available.
const startupTimeout = 60_000;

class CommandTimeoutError extends Error {}

function launchPilotBrowser(directory, executable) {
  const profile = mkdtempSync(join(directory, 'chrome-'));
  const chrome = spawn(
    executable,
    [
      '--headless',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-networking',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      '--no-proxy-server',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost',
      `--user-data-dir=${profile}`,
      '--remote-debugging-pipe',
      'about:blank'
    ],
    {
      stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'],
      env: {
        ...process.env,
        ['HOME']: directory,
        ['XDG_CACHE_HOME']: join(directory, 'cache'),
        ['XDG_CONFIG_HOME']: join(directory, 'config')
      }
    }
  );
  const pending = new Map();
  let log = '';
  let buffer = '';
  let sequence = 0;
  let closed = false;
  const exited = new Promise((resolve) => chrome.once('close', resolve));
  const fail = () => {
    closed = true;
    for (const reply of pending.values()) {
      reply.reject(new Error(`Chrome closed: ${log}`));
    }
  };
  const recordError = (error) => {
    log += error.message;
  };
  chrome.on('error', recordError);
  chrome.on('close', fail);
  chrome.stdio[2].on('data', (chunk) => {
    log += chunk;
  });
  chrome.stdio[3].on('error', recordError);
  chrome.stdio[4].setEncoding('utf8').on('data', (chunk) => {
    const messages = (buffer + chunk).split('\0');
    buffer = messages.pop() ?? '';
    for (const message of messages) {
      const { id, result, error } = JSON.parse(message);
      const reply = pending.get(id);
      if (error) {
        reply?.reject(new Error(error.message));
      } else {
        reply?.resolve(result);
      }
    }
  });
  function send(method, params = {}, sessionId, timeoutMs = 15_000) {
    if (closed) {
      return Promise.reject(new Error(`Chrome closed: ${log}`));
    }
    const id = ++sequence;
    const promise = new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new CommandTimeoutError(`${method} timed out: ${log}`)), timeoutMs);
      pending.set(id, {
        resolve: (value) => {
          clearTimeout(timeout);
          resolve(value);
        },
        reject: (error) => {
          clearTimeout(timeout);
          reject(error);
        }
      });
      chrome.stdio[3].write(`${JSON.stringify({ id, method, params, sessionId })}\0`);
    });
    return promise.finally(() => pending.delete(id));
  }
  async function close() {
    if (!closed) {
      chrome.kill('SIGTERM');
    }
    await exited;
  }
  return { send, close };
}

async function startPilotBrowser(directory, executable) {
  const browser = launchPilotBrowser(directory, executable);
  try {
    const { product } = await browser.send('Browser.getVersion', {}, undefined, startupTimeout);
    const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' }, undefined, startupTimeout);
    return { ...browser, product, targetId };
  } catch (error) {
    await browser.close();
    throw error;
  }
}

export async function withPilotBrowser(directory, run, executable = chromePath) {
  const { send, close, product, targetId } = await startPilotBrowser(directory, executable).catch((error) => {
    if (error instanceof CommandTimeoutError) {
      return startPilotBrowser(directory, executable);
    }
    throw error;
  });
  try {
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const page = (method, params) => send(method, params, sessionId);
    const evaluate = async (expression) => {
      const { result, exceptionDetails } = await page('Runtime.evaluate', {
        expression,
        returnByValue: true,
        awaitPromise: true
      });
      if (exceptionDetails) {
        throw new Error(result.description ?? exceptionDetails.text);
      }
      return result.value;
    };
    await run({ page, evaluate, product });
  } finally {
    await close();
  }
}
