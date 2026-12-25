/* Writes the licence text of every library that ends up in the app to apps/web/public/licences.txt.
   Run it after adding or updating a library: pnpm licences */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const json = execFileSync('pnpm', ['licenses', 'list', '--prod', '--json', '--recursive'], {
  cwd: root,
  encoding: 'utf8',
  maxBuffer: 5e7,
});
const all = Object.values(JSON.parse(json))
  .flat()
  .sort((a, b) => a.name.localeCompare(b.name));

const parts = all.map((p) => {
  const file = readdirSync(p.paths[0]).find((n) => /^(licen[cs]e|copying)/i.test(n));
  const text = file
    ? readFileSync(join(p.paths[0], file), 'utf8').trim()
    : `Licence: ${p.license}. The package ships no licence file. ${p.homepage ?? ''}`;
  return `${p.name} ${p.versions.join(', ')} (${p.license})\n\n${text}`;
});
parts.push('Archivo and Geist fonts (SIL Open Font License 1.1)\n\nhttps://openfontlicense.org');
const line = `\n\n${'-'.repeat(78)}\n\n`;
writeFileSync(join(root, 'apps/web/public/licences.txt'), `Libraries used by PixelVolt${line}${parts.join(line)}\n`);
console.log(`${all.length} libraries`);
