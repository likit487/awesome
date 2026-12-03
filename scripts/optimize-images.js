/**
 * Build-time image optimiser.
 * Converts the source PNG artwork into web-friendly JPEGs.
 *
 * sharp is a dev-only dependency and is not installed by default:
 *   npm install --no-save sharp && node scripts/optimize-images.js
 * The optimised JPEGs are already committed in public/images, so this is only
 * needed when you replace the artwork.
 */
const path = require('node:path');
const fs = require('node:fs');

let sharp;
try {
  sharp = require('sharp');
} catch (error) {
  console.error('This script needs sharp. Install it first:\n  npm install --no-save sharp');
  process.exit(1);
}

const dir = path.join(__dirname, '..', 'public', 'images');

const jobs = [
  { file: 'hero.png', out: 'hero.jpg', width: 1920, quality: 80 },
  { file: 'hero.png', out: 'hero-md.jpg', width: 1200, quality: 78 },
  { file: 'about.png', out: 'about.jpg', width: 1400, quality: 80 },
  { file: 'route-texture.png', out: 'route-texture.jpg', width: 1920, quality: 70 },
  ...Array.from({ length: 6 }, (_, i) => ({
    file: `gallery-${i + 1}.png`,
    out: `gallery-${i + 1}.jpg`,
    width: 900,
    quality: 80,
  })),
];

(async () => {
  for (const job of jobs) {
    const src = path.join(dir, job.file);
    if (!fs.existsSync(src)) {
      console.warn('skip (missing):', job.file);
      continue;
    }
    const dest = path.join(dir, job.out);
    await sharp(src).resize({ width: job.width, withoutEnlargement: true }).jpeg({ quality: job.quality, mozjpeg: true }).toFile(dest);
    const kb = (fs.statSync(dest).size / 1024).toFixed(0);
    console.log(`${job.out.padEnd(20)} ${job.width}px  ${kb} KB`);
  }
})();
