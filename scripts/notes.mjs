#!/usr/bin/env node
// Prints one version's notes from CHANGELOG.md, for its GitHub release: node scripts/notes.mjs 0.1.5
import fs from 'node:fs';

export function notes(changelog, version) {
  const part = changelog.split(/^## /m).find((p) => p.startsWith(`[${version}]`));
  if (!part) throw new Error(`CHANGELOG.md has no section for ${version}`);
  return part.split('\n').slice(1).join('\n').trim();
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(new URL(import.meta.url))) {
  console.log(notes(fs.readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8'), process.argv[2]));
}
