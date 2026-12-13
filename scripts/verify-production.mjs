import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';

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

async function compareAsset(path) {
  const expected = await readFile(resolve(assetDirectory, path));
  const response = await fetchAsset(path);
  if (!expected.equals(Buffer.from(await response.arrayBuffer()))) {
    throw new Error(path + ' does not match the expected release');
  }
}

try {
  await compareAsset('release.json');

  const homepage = await (await fetchAsset('/')).text();
  if (!homepage.includes('<title>GIF Maker for Govee Net Lights</title>')) {
    throw new Error('The homepage title did not match the GIF Maker');
  }

  const assets = (await readdir(assetDirectory)).filter(name => /\.(js|css)$/.test(name));
  if (!assets.includes('studio.js') || !assets.includes('studio.css')) {
    throw new Error('The expected release is missing the editor script or stylesheet');
  }
  await Promise.all(assets.map(compareAsset));
  console.log('Verified the release marker, homepage, and ' + assets.length + ' JavaScript and CSS assets.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
