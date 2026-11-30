// Notification icons for Android:
//  - small icon (status bar + notification header): Android only uses its SHAPE, drawn as a
//    single colour, so it must be white on transparent. We cut the bike out of the photo.
//  - large icon: the full-colour app icon, shown inside the notification.
// Run: node assets/logo/build-notification-icons.cjs [bike-photo.webp]
// Wired up in capacitor.config.ts (LocalNotifications.smallIcon / iconColor) and notifications.ts (largeIcon).

const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const web = path.resolve(__dirname, '..', '..');
const res = path.join(web, 'android', 'app', 'src', 'main', 'res');
const photo = path.join(__dirname, process.argv[2] || 'bike-photo.webp');
const NAME = 'ic_stat_speedtrack';
// Android status-bar icon sizes: 24dp at each density.
const SIZES = { mdpi: 24, hdpi: 36, xhdpi: 48, xxhdpi: 72, xxxhdpi: 96 };

(async () => {
  // Same background keying as build-icons.cjs: the backdrop is dark and blue-tinted.
  const { data, info } = await sharp(photo).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const border = [];
  for (let x = 0; x < W; x += 4) border.push([x, 2], [x, H - 3]);
  for (let y = 0; y < H; y += 4) border.push([2, y], [W - 3, y]);
  const chan = c => border.map(([x, y]) => data[(y * W + x) * 3 + c]).sort((a, b) => a - b)[border.length >> 1];
  const bg = [chan(0), chan(1), chan(2)];
  const mask = Buffer.alloc(W * H * 4);
  for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const lum = 0.3 * r + 0.59 * g + 0.11 * b;
    const blueness = b - Math.max(r, g);
    const dist = Math.hypot(r - bg[0], g - bg[1], b - bg[2]);
    const a = lum > 55 ? 1 : Math.min(1, Math.max(0, (dist - 10) / 18, (14 - blueness) / 10));
    // white silhouette; alpha = how much this pixel is "bike"
    mask[j] = mask[j + 1] = mask[j + 2] = 255;
    mask[j + 3] = a > 0.45 ? 255 : 0;
  }
  // Keep only the largest connected shape (the bike); drops floor-shadow specks.
  const solid = new Uint8Array(W * H);
  for (let p = 0; p < solid.length; p++) solid[p] = mask[p * 4 + 3] ? 1 : 0;
  const label = new Int32Array(W * H);
  const stack = new Int32Array(W * H);
  let best = 0, bestSize = 0, next = 1;
  for (let s = 0; s < solid.length; s++) {
    if (!solid[s] || label[s]) continue;
    let top = 0, size = 0;
    stack[top++] = s; label[s] = next;
    while (top) {
      const p = stack[--top]; size++;
      const x = p % W;
      for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) {
        if (q >= 0 && q < solid.length && solid[q] && !label[q]) { label[q] = next; stack[top++] = q; }
      }
    }
    if (size > bestSize) { bestSize = size; best = next; }
    next++;
  }
  for (let p = 0; p < solid.length; p++) if (label[p] !== best) mask[p * 4 + 3] = 0;
  const silhouette = await sharp(mask, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
  const trimmed = await sharp(silhouette).trim().png().toBuffer();

  for (const [density, size] of Object.entries(SIZES)) {
    const inner = Math.round(size * (22 / 24)); // 1dp padding each side, per Android guidelines
    const icon = await sharp(trimmed).resize(inner, inner, { fit: 'inside' }).toBuffer();
    const dir = path.join(res, `drawable-${density}`);
    fs.mkdirSync(dir, { recursive: true });
    await sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: icon, gravity: 'center' }])
      .png()
      .toFile(path.join(dir, `${NAME}.png`));
  }

  // Large icon: the app icon in full colour.
  const appIcon = path.join(web, 'assets', 'icon-only.png');
  await sharp(appIcon).resize(256, 256).png().toFile(path.join(res, 'drawable', 'ic_notification_large.png'));

  console.log(`Wrote ${Object.keys(SIZES).length} x ${NAME}.png and drawable/ic_notification_large.png`);
})().catch(err => { console.error(err); process.exit(1); });
