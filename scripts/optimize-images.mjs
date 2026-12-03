// Converte as fotos de public/images (.jpg/.jpeg/.png) para WebP otimizado.
// Gera duas larguras por foto: <nome>.webp (1600 px) e <nome>-800.webp (800 px, telemóvel).
// Uso: npm run images
import { readdir, stat } from 'node:fs/promises';
import { join, parse } from 'node:path';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../public/images/', import.meta.url));
const files = (await readdir(dir)).filter((f) => /\.(jpe?g|png)$/i.test(f));
if (!files.length) {
  console.log('Nenhuma foto .jpg/.png em public/images.');
  process.exit(0);
}

for (const f of files) {
  const src = join(dir, f);
  const { name } = parse(f);
  const before = (await stat(src)).size;
  for (const [width, suffix, quality] of [
    [1600, '', 78],
    [800, '-800', 74],
  ]) {
    const out = join(dir, `${name}${suffix}.webp`);
    await sharp(src).rotate().resize({ width, withoutEnlargement: true }).webp({ quality, effort: 6 }).toFile(out);
    const after = (await stat(out)).size;
    console.log(`${f} -> ${name}${suffix}.webp  ${(before / 1024).toFixed(0)} KB -> ${(after / 1024).toFixed(0)} KB`);
  }
}
