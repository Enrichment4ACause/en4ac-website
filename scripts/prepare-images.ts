import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { images, imageSource } from '../src/lib/images';

await mkdir('public/images/optimized', { recursive: true });
for (const name of Object.keys(images) as (keyof typeof images)[]) {
  const image = images[name];
  for (const width of image.widths) {
    await sharp(`public/images/${image.file}`)
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toFile(`public${imageSource(name, width)}`);
  }
}
console.log('Prepared responsive WebP images.');
