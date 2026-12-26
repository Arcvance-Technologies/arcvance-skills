#!/usr/bin/env node
// One version in every file that has one. "npm run bump" goes 0.1.0 → 0.1.1; "npm run bump -- major" goes to 1.0.0.
import fs from 'node:fs';

const FILES = ['package.json', 'src/.claude-plugin/plugin.json'];
const root = new URL('../', import.meta.url);
const read = (f) => fs.readFileSync(new URL(f, root), 'utf8');

export function next(version, step) {
  const [major, minor, patch] = version.split('.').map(Number);
  if (step === 'major') return `${major + 1}.0.0`;
  if (step === 'minor') return `${major}.${minor + 1}.0`;
  if (step === 'patch') return `${major}.${minor}.${patch + 1}`;
  if (/^\d+\.\d+\.\d+$/.test(step)) return step;
  throw new Error('use patch (small change), minor, major (big launch) or an exact version such as 0.1.0');
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(new URL(import.meta.url))) {
  const version = next(JSON.parse(read('package.json')).version, process.argv[2] ?? 'patch');
  for (const f of FILES) fs.writeFileSync(new URL(f, root), read(f).replace(/("version":\s*")[^"]+(")/, `$1${version}$2`));
  console.log(`version ${version}. Run npm run build, commit and push; people get it with "npx skills update".`);
}
