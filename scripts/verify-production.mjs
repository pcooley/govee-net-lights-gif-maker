import { readFile, readdir } from 'node:fs/promises';
import { resolve, sep } from 'node:path';

const [site, assetDirectory = 'dist'] = process.argv.slice(2);
const root = new URL(site);
const nonce = Date.now().toString();

async function fetchAsset(path) {
  const url = new URL(path, root);
  url.searchParams.set('release-check', nonce);
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(path + ' returned HTTP ' + response.status);
  return response;
}

async function compareAsset(path, requestPath = path) {
  const expected = await readFile(resolve(assetDirectory, path));
  const response = await fetchAsset(requestPath);
  if (!expected.equals(Buffer.from(await response.arrayBuffer()))) {
    throw new Error(path + ' does not match the expected release');
  }
}

try {
  await compareAsset('release.json');

  await compareAsset('index.html', '/');

  const assets = (await readdir(assetDirectory, { recursive: true, withFileTypes: true }))
    .filter(entry => entry.isFile())
    .map(entry => resolve(entry.parentPath, entry.name).slice(resolve(assetDirectory).length + 1).split(sep).join('/'))
    .filter(name => /\.(js|css)$/.test(name));
  if (!assets.includes('studio.js') || !assets.includes('studio.css')) {
    throw new Error('The expected release is missing the editor script or stylesheet');
  }
  await Promise.all(assets.map(path => compareAsset(path)));
  console.log('Verified the release marker, homepage, and ' + assets.length + ' JavaScript and CSS assets.');
} catch (error) {
  console.error(root.hostname + ': ' + error.message);
  process.exitCode = 1;
}
