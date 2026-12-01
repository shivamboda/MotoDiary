// Generates every app icon / logo / splash file from one source in this folder.
//
//   node assets/logo/build-icons.cjs icon-diary.png      Moto Diary artwork (current app icon)
//   node assets/logo/build-icons.cjs diary               SVG redraw of the Moto Diary icon
//   node assets/logo/build-icons.cjs icon-art.webp       finished icon artwork
//   node assets/logo/build-icons.cjs bike-photo.webp     a photo of a bike on a plain dark background
//   node assets/logo/build-icons.cjs roadster            an SVG design (roadster | road | gauge | wheel)
//   npx capacitor-assets generate --android              then regenerate Android res/
//
// SVG sources must be 1024x1024 designs whose first <rect> is the full-bleed background.
// Photo sources: the bike is cut out from its background and placed on a matching gradient,
// so it can be sized independently for the home-screen icon, Android's round mask and the splash.

const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const arg = process.argv[2] || 'bike-photo.webp';
const web = path.resolve(__dirname, '..', '..');
const isPhoto = /\.(webp|png|jpe?g)$/i.test(arg);

const toPng = (input, size) => sharp(input, { density: 300 }).resize(size, size).png().toBuffer();
const roundedMask = (size, radiusFrac) =>
  Buffer.from(`<svg width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${Math.round(size * radiusFrac)}"/></svg>`);

/** Place a transparent mark centred on `bg`, scaled so it fits within `frac` of the canvas. */
async function compose(canvas, frac, mark, bg, offsetY = 0) {
  const meta = await sharp(mark).metadata();
  const scale = Math.min((canvas * frac) / meta.width, (canvas * frac) / meta.height);
  const w = Math.round(meta.width * scale), h = Math.round(meta.height * scale);
  const resized = await sharp(mark).resize(w, h).png().toBuffer();
  const base = bg ? sharp(await sharp(bg).resize(canvas, canvas).png().toBuffer())
    : sharp({ create: { width: canvas, height: canvas, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } });
  return base
    .composite([{ input: resized, left: Math.round((canvas - w) / 2), top: Math.round((canvas - h) / 2 + canvas * offsetY) }])
    .png()
    .toBuffer();
}

// ---------- photo source ----------
async function photoSource(file) {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;

  // Background colour = median of the border pixels.
  const border = [];
  for (let x = 0; x < W; x += 4) border.push([x, 2], [x, H - 3]);
  for (let y = 0; y < H; y += 4) border.push([2, y], [W - 3, y]);
  const chan = c => border.map(([x, y]) => data[(y * W + x) * 3 + c]).sort((a, b) => a - b)[border.length >> 1];
  const bgRGB = [chan(0), chan(1), chan(2)];

  // Key out the backdrop: it is dark and blue-tinted; tyres/engine are dark but neutral, paint is bright.
  // Mistakes are invisible anyway because the cut-out goes back onto a matching backdrop.
  const rgba = Buffer.alloc(W * H * 4);
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const lum = 0.3 * r + 0.59 * g + 0.11 * b;
    const blueness = b - Math.max(r, g);
    const dist = Math.hypot(r - bgRGB[0], g - bgRGB[1], b - bgRGB[2]);
    let a = lum > 55 ? 1 : Math.min(1, Math.max(0, (dist - 10) / 18, (14 - blueness) / 10));
    rgba[j] = r; rgba[j + 1] = g; rgba[j + 2] = b; rgba[j + 3] = Math.round(a * 255);
    if (a > 0.5) {
      const p = j / 4, x = p % W, y = (p / W) | 0;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  const pad = Math.round(W * 0.01);
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W - 1, x1 + pad); y1 = Math.min(H - 1, y1 + pad);
  const cutout = await sharp(rgba, { raw: { width: W, height: H, channels: 4 } })
    .extract({ left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 })
    .png()
    .toBuffer();

  // Backdrop that matches the photo: soft lighter centre fading to the border colour.
  const hex = c => '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const centre = hex(bgRGB.map((v, k) => v + [8, 14, 30][k]));
  const backdrop = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">
    <defs><radialGradient id="g" cx="0.5" cy="0.45" r="0.75"><stop offset="0" stop-color="${centre}"/><stop offset="1" stop-color="${hex(bgRGB)}"/></radialGradient></defs>
    <rect width="1024" height="1024" fill="url(#g)"/></svg>`);

  console.log(`backdrop ${hex(bgRGB)}, bike ${x1 - x0 + 1}x${y1 - y0 + 1}px`);
  return {
    // Full-bleed square: bike fills most of the width, nudged down a touch to sit on its "ground".
    square: size => compose(size, 0.9, cutout, backdrop, 0.02).then(b => sharp(b).resize(size, size).png().toBuffer()),
    // Launchers show the middle 72/108 of an adaptive icon and guarantee a 66/108 circle;
    // 55% of the layer ≈ 82% of the visible icon, keeping the wheels inside round masks.
    foreground: () => compose(1024, 0.55, cutout, null),
    background: () => toPng(backdrop, 1024),
    splash: () => compose(2732, 0.5, cutout, backdrop),
    label: path.basename(file),
  };
}

// ---------- finished artwork (icon-*.png / icon-art.webp) ----------
// A ready-made icon picture: crop to its tile, fill the tile's rounded corners with matching
// colours (left/right), and use it full-bleed. The picture itself is not altered.
const ART = {
  // Moto Diary icon: tile inside a grey surround; navy on the left, charcoal on the right.
  'icon-diary.png': { box: { left: 15, top: 13, width: 310, height: 314 }, left: '#0C2137', right: '#3B3B39', radius: 150, feather: 6 },
  // Earlier artwork: navy panel inside a gold frame.
  'icon-art.webp': { box: { left: 122, top: 118, width: 780, height: 780 }, left: '#1B2840', right: '#232F48', radius: 190, feather: 14 },
};
async function artSource(file) {
  const cfg = ART[path.basename(file)];
  const panel = await sharp(file).extract(cfg.box).resize(1024, 1024, { fit: 'fill', kernel: 'lanczos3' }).png().toBuffer();
  const backdrop = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">
    <rect width="512" height="1024" fill="${cfg.left}"/><rect x="512" width="512" height="1024" fill="${cfg.right}"/></svg>`);
  // Rounded, feathered mask hides whatever shows in the tile's corners.
  const mask = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024">
    <rect x="8" y="8" width="1008" height="1008" rx="${cfg.radius}" fill="#fff"/></svg>`)).blur(cfg.feather).png().toBuffer();
  const mark = await sharp(panel).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
  const tile = await sharp(backdrop).composite([{ input: mark }]).png().toBuffer();
  const rounded = await sharp(tile).composite([{ input: roundedMask(1024, 0.22), blend: 'dest-in' }]).png().toBuffer();
  return {
    square: size => sharp(tile).resize(size, size).png().toBuffer(),
    // Visible part of an adaptive icon is the middle 72/108 (~67%): the whole tile fills it.
    foreground: () => compose(1024, 0.68, tile, null),
    background: () => toPng(backdrop, 1024),
    splash: () => compose(2732, 0.3, rounded, Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="${cfg.left}"/></svg>`)),
    label: path.basename(file),
  };
}

// ---------- SVG source ----------
function svgSource(name) {
  const svg = fs.readFileSync(path.join(__dirname, `${name}.svg`), 'utf8');
  const markOnly = svg.replace(/<rect[^>]*width="1024"[^>]*\/>/g, '').replace(/<ellipse[^>]*\/>/g, '');
  const square = svg.replace(/<rect([^>]*?)rx="\d+"/, '<rect$1');
  const bgOnly = svg.replace(/(<rect[^>]*\/>)[\s\S]*<\/svg>/, '$1</svg>').replace(/rx="\d+"/, '');
  const trimmedMark = async () => sharp(await toPng(Buffer.from(markOnly), 2048)).trim().png().toBuffer();
  if (svg.includes('data-fullbleed')) {
    // Whole-tile illustrations (background is part of the art, things run off the edges):
    // the adaptive icon shows the full square in its visible middle 72/108 (~67%).
    const tile = () => toPng(Buffer.from(svg), 1024);
    const rounded = async () => sharp(await tile())
      .composite([{ input: roundedMask(1024, 0.22), blend: 'dest-in' }]).png().toBuffer();
    return {
      square: size => toPng(Buffer.from(svg), size),
      foreground: async () => compose(1024, 0.68, await tile(), null),
      background: () => toPng(Buffer.from(bgOnly), 1024),
      splash: async () => compose(2732, 0.3, await rounded(), Buffer.from(bgOnly)),
      label: `${name}.svg`,
    };
  }
  return {
    square: size => toPng(Buffer.from(square), size),
    foreground: async () => compose(1024, 0.58, await trimmedMark(), null),
    background: () => toPng(Buffer.from(bgOnly), 1024),
    // Splash uses the icon's own background, so the app opens on the same colour as its icon.
    splash: async () => compose(2732, 0.42, await trimmedMark(), Buffer.from(bgOnly)),
    svg,
    label: `${name}.svg`,
  };
}

(async () => {
  const assets = path.join(web, 'assets');
  // Back up the original Speed 400 artwork once.
  const legacy = path.join(assets, 'legacy-speed400');
  if (!fs.existsSync(legacy)) {
    fs.mkdirSync(legacy);
    for (const f of ['assets/icon.png', 'assets/splash.png', 'public/logo.png', 'public/favicon.svg']) {
      const src = path.join(web, f);
      if (fs.existsSync(src)) fs.copyFileSync(src, path.join(legacy, path.basename(f)));
    }
    const icons = path.join(web, 'icons');
    if (fs.existsSync(icons)) fs.cpSync(icons, path.join(legacy, 'icons'), { recursive: true });
  }

  const src = ART[arg] ? await artSource(path.join(__dirname, arg))
    : isPhoto ? await photoSource(path.join(__dirname, arg)) : svgSource(arg);

  // Inputs for `npx capacitor-assets generate`.
  const square1024 = await src.square(1024);
  fs.writeFileSync(path.join(assets, 'icon-only.png'), square1024);
  fs.writeFileSync(path.join(assets, 'icon.png'), await src.square(2048));
  fs.writeFileSync(path.join(assets, 'icon-foreground.png'), await src.foreground());
  fs.writeFileSync(path.join(assets, 'icon-background.png'), await src.background());
  const splash = await src.splash();
  for (const file of ['splash.png', 'splash-dark.png']) fs.writeFileSync(path.join(assets, file), splash);

  // Web app: rounded logo for the sidebar/onboarding, square PWA icons, favicon.
  const rounded = size => sharp(square1024).resize(size, size)
    .composite([{ input: roundedMask(size, 0.22), blend: 'dest-in' }]).png().toBuffer();
  fs.writeFileSync(path.join(web, 'public', 'logo.png'), await rounded(512));
  if (src.svg) {
    fs.writeFileSync(path.join(web, 'public', 'favicon.svg'), src.svg);
  } else {
    const fav = (await rounded(64)).toString('base64');
    fs.writeFileSync(path.join(web, 'public', 'favicon.svg'),
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 64 64"><image width="64" height="64" href="data:image/png;base64,${fav}"/></svg>`);
  }
  for (const size of [48, 72, 96, 128, 192, 256, 512]) {
    await sharp(square1024).resize(size, size).webp({ quality: 90 }).toFile(path.join(web, 'icons', `icon-${size}.webp`));
  }

  console.log(`Generated icons from ${src.label}`);
})().catch(err => {
  console.error(err);
  process.exit(1);
});
