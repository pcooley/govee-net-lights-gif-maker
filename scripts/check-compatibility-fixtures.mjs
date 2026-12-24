import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

const corpus = 'docs/fixtures/compatibility';
const recordPath = 'docs/compatibility-overrides.json';
const base = process.argv[2];
if (!base) throw new Error('Usage: node scripts/check-compatibility-fixtures.mjs <base-ref>');
const git = (...args) => execFileSync('git', args);
const baseCommit = git('rev-parse', '--verify', '--end-of-options', base + '^{commit}').toString().trim();
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const changes = git('diff', '--no-renames', '--name-only', '--diff-filter=MDT', '-z',
  baseCommit, '--', corpus).toString().split('\0').filter(path => path.endsWith('.json'));
const records = JSON.parse(readFileSync(recordPath, 'utf8'));
for (const path of changes) {
  const fixture = basename(path, '.json');
  const before = digest(git('show', baseCommit + ':' + path));
  let after;
  try {
    after = digest(readFileSync(path));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    throw new Error('Retain the historical fixture: ' + path);
  }
  if (!records.some(record =>
    record.fixture === fixture && record.before === before && record.after === after &&
    /^https:\/\/github\.com\/pcooley\/govee-net-lights-gif-maker\/issues\/[1-9]\d*$/.test(record.issue) &&
    typeof record.recovery === 'string' && record.recovery.trim()
  )) {
    throw new Error('A scoped compatibility override is required for ' + path +
      '\nBefore SHA-256: ' + before + '\nAfter SHA-256: ' + after);
  }
}
console.log('Historical compatibility fixtures verified.');
