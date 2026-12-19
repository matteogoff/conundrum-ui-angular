// Waits until the host and every remote in the federation manifest answer, then exits. VS Code's
// "web-ready" task runs it before opening the browser: the host loads its remotes once, as the page
// starts, so a page opened before they are up says "This feature is currently unavailable" until
// it's reloaded.
//
// Usage: node wait-for-dev-servers.mjs [seconds to wait, default 180]
import { readFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';

const manifest = JSON.parse(readFileSync(new URL('./public/federation.manifest.json', import.meta.url), 'utf8'));
const servers = { host: 'https://localhost:50700/remoteEntry.json', ...manifest };
const timeoutSeconds = Number(process.argv[2] ?? 180);
const deadline = Date.now() + timeoutSeconds * 1000;

/** Whether the URL answers 200. Only checks that it's up, so the dev certificate needn't be trusted. */
function answers(url) {
  return new Promise((resolve) => {
    const client = url.startsWith('https:') ? https : http;
    const request = client.get(url, { rejectUnauthorized: false, timeout: 5000 }, (response) => {
      response.resume();
      resolve(response.statusCode === 200);
    });
    request.on('timeout', () => request.destroy());
    request.on('error', () => resolve(false));
  });
}

async function waitFor([name, url]) {
  while (Date.now() < deadline) {
    if (await answers(url)) {
      console.log(`${name} is up (${url})`);
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  console.error(`${name} did not answer within ${timeoutSeconds} s (${url}). Check the serve-web terminal.`);
  return false;
}

const results = await Promise.all(Object.entries(servers).map(waitFor));
process.exit(results.every(Boolean) ? 0 : 1);
