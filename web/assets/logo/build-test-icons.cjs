// Makes TEST-badged launcher icons for the "fresh" test build (android/app/src/fresh/res),
// from the real app's generated icons. Re-run after regenerating the real icons:
//   node assets/logo/build-test-icons.cjs

const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const res = path.resolve(__dirname, '..', '..', 'android', 'app', 'src');
const densities = ['ldpi', 'mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi'];

/** Gold pill with "TEST", sized relative to the icon. `y` = vertical centre (0..1). */
function badge(size, widthFrac, y) {
  const w = Math.round(size * widthFrac);
  const h = Math.round(w * 0.38);
  const top = Math.round(size * y - h / 2);
  const left = Math.round((size - w) / 2);
  const font = Math.round(h * 0.62);
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <rect x="${left}" y="${top}" width="${w}" height="${h}" rx="${h / 2}" fill="#E8A020" stroke="#141826" stroke-width="${Math.max(1, size / 96)}"/>
    <text x="${size / 2}" y="${top + h / 2}" dy="0.36em" text-anchor="middle" font-family="Arial, Helvetica, sans-serif"
      font-weight="800" font-size="${font}" letter-spacing="${font * 0.08}" fill="#141826">TEST</text>
  </svg>`);
}

(async () => {
  let n = 0;
  for (const d of densities) {
    const srcDir = path.join(res, 'main', 'res', `mipmap-${d}`);
    const outDir = path.join(res, 'fresh', 'res', `mipmap-${d}`);
    if (!fs.existsSync(srcDir)) continue;
    fs.mkdirSync(outDir, { recursive: true });
    for (const [file, widthFrac, y] of [
      // Legacy square/round icons: badge near the bottom.
      ['ic_launcher.png', 0.56, 0.8],
      ['ic_launcher_round.png', 0.5, 0.8],
      // Adaptive foreground: launchers crop to the middle, so keep the badge inside the safe zone.
      ['ic_launcher_foreground.png', 0.36, 0.7],
    ]) {
      const src = path.join(srcDir, file);
      if (!fs.existsSync(src)) continue;
      const { width } = await sharp(src).metadata();
      await sharp(src).composite([{ input: badge(width, widthFrac, y) }]).png().toFile(path.join(outDir, file));
      n++;
    }
  }
  console.log(`Wrote ${n} TEST-badged icons to android/app/src/fresh/res`);
})().catch(err => { console.error(err); process.exit(1); });
