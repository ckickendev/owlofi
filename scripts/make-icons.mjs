/**
 * Draws the app icon, the splash image and the Google Play pictures from the
 * Owlofi owl.
 * Needs Microsoft Edge or Chrome: set BROWSER to its path if it is not found.
 *
 *   node scripts/make-icons.mjs
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'assets', 'images');
const STORE = path.join(ROOT, 'store', 'listing', 'en-US');
const SIZE = 1024;

const BROWSERS = [
  process.env.BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
];

// Same shapes and colors as src/components/scenes/Owl.tsx, eyes half closed.
const OWL = `
  <path d="M446 246l26 12h56l26-12-4 34H450z" fill="#6f5b4c"/>
  <ellipse cx="500" cy="332" rx="62" ry="72" fill="#6f5b4c"/>
  <ellipse cx="500" cy="354" rx="38" ry="46" fill="#a58d76"/>
  <path d="M478 344q6 7 12 0M500 344q6 7 12 0M489 360q6 7 12 0M478 376q6 7 12 0M500 376q6 7 12 0"
    fill="none" stroke="#7d6756" stroke-width="3" stroke-linecap="round"/>
  <path d="M440 318q-12 42 14 70q8-34-2-74zM560 318q12 42-14 70q-8-34 2-74z" fill="#57463a"/>
  <circle cx="476" cy="286" r="27" fill="#d9c4a5"/><circle cx="524" cy="286" r="27" fill="#d9c4a5"/>
  <circle cx="476" cy="286" r="19" fill="#f2b36b"/><circle cx="524" cy="286" r="19" fill="#f2b36b"/>
  <circle cx="477" cy="286" r="11" fill="#17130f"/><circle cx="523" cy="286" r="11" fill="#17130f"/>
  <circle cx="481" cy="288" r="3.5" fill="#fff"/><circle cx="527" cy="288" r="3.5" fill="#fff"/>
  <clipPath id="l"><circle cx="476" cy="286" r="19"/></clipPath>
  <clipPath id="r"><circle cx="524" cy="286" r="19"/></clipPath>
  <rect clip-path="url(#l)" x="456" y="260" width="40" height="21" fill="#8a7361"/>
  <rect clip-path="url(#r)" x="504" y="260" width="40" height="21" fill="#8a7361"/>
  <path d="M493 299h14l-7 14z" fill="#e8a04e"/>
  <path d="M440 288C440 208 560 208 560 288" fill="none" stroke="#93a9dd" stroke-width="9"/>
  <rect x="430" y="272" width="19" height="42" rx="9" fill="#93a9dd"/>
  <rect x="551" y="272" width="19" height="42" rx="9" fill="#93a9dd"/>`;
const FEET = `<path d="M478 402v-7M486 402v-7M514 402v-7M522 402v-7" stroke="#e8a04e" stroke-width="5" stroke-linecap="round"/>`;

// One color for Android's themed icons: the eyes and beak are holes.
const OWL_MONO = `
  <mask id="m">
    <rect x="300" y="100" width="400" height="500" fill="#fff"/>
    <circle cx="476" cy="286" r="21"/><circle cx="524" cy="286" r="21"/>
    <path d="M493 303h14l-7 14z"/>
    <path d="M449 288C449 220 551 220 551 288" fill="none" stroke="#000" stroke-width="4"/>
  </mask>
  <g fill="#fff"><g mask="url(#m)">
    <path d="M446 246l26 12h56l26-12-4 34H450z"/><ellipse cx="500" cy="332" rx="62" ry="72"/>
    <circle cx="476" cy="286" r="27"/><circle cx="524" cy="286" r="27"/></g>
    <circle cx="476" cy="288" r="10"/><circle cx="524" cy="288" r="10"/>
    <path d="M440 288C440 208 560 208 560 288" fill="none" stroke="#fff" stroke-width="9"/>
    <rect x="430" y="272" width="19" height="42" rx="9"/><rect x="551" y="272" width="19" height="42" rx="9"/>
  </g>`;

const NIGHT = `
  <defs><radialGradient id="g" cx="50%" cy="42%" r="60%">
    <stop offset="0" stop-color="#323c5c"/><stop offset="1" stop-color="#141a2e"/>
  </radialGradient></defs>
  <rect width="${SIZE}" height="${SIZE}" fill="url(#g)"/>`;

/** Places the owl so that (cx, cy) in its own drawing lands mid-image. */
const place = (art, scale, cx, cy) =>
  `<g transform="translate(${SIZE / 2} ${SIZE / 2}) scale(${scale}) translate(${-cx} ${-cy})">${art}</g>`;

const square = (art, size = SIZE) => ({ width: size, height: size, art });

const RAIN = Array.from({ length: 46 }, (_, i) => {
  const x = (i * 389) % 1024;
  const y = (i * 211) % 430;
  return `<path d="M${x} ${y}l-5 ${20 + ((i * 7) % 22)}"/>`;
}).join('');

// Google Play may cover the edges, so everything that matters is in the middle.
const FEATURE = `
  <defs><radialGradient id="f" cx="70%" cy="70%" r="75%">
    <stop offset="0" stop-color="#4a3f45"/><stop offset=".55" stop-color="#1c2440"/>
    <stop offset="1" stop-color="#141a2e"/>
  </radialGradient></defs>
  <rect width="1024" height="500" fill="url(#f)"/>
  <g stroke="#93a9dd" stroke-width="2.5" stroke-linecap="round" opacity=".35">${RAIN}</g>
  <rect y="432" width="1024" height="68" fill="#0d1222"/>
  <g transform="translate(700 262) scale(1.9) translate(-500 -312)">${OWL}${FEET}</g>
  <text x="120" y="248" fill="#ece8df" font-family="Segoe UI, Arial, sans-serif"
    font-size="92" font-weight="600">Owlofi</text>
  <text x="124" y="306" fill="#b3b6c6" font-family="Segoe UI, Arial, sans-serif"
    font-size="30">Night music that fades into rain</text>`;

const IMAGES = {
  [path.join(OUT, 'icon.png')]: square(NIGHT + place(OWL, 5.2, 500, 304)),
  // Launchers may cut everything outside the middle 66% of the adaptive icon.
  [path.join(OUT, 'android-icon-background.png')]: square(NIGHT),
  [path.join(OUT, 'android-icon-foreground.png')]: square(
    place(OWL, 3.7, 500, 304)
  ),
  [path.join(OUT, 'android-icon-monochrome.png')]: square(
    place(OWL_MONO, 3.7, 500, 304)
  ),
  [path.join(OUT, 'splash-icon.png')]: square(place(OWL + FEET, 5, 500, 312)),
  [path.join(STORE, 'icon.png')]: square(
    `<g transform="scale(.5)">${NIGHT}${place(OWL, 5.2, 500, 304)}</g>`,
    512
  ),
  [path.join(STORE, 'feature-graphic.png')]: {
    width: 1024,
    height: 500,
    art: FEATURE,
  },
};

const browser = BROWSERS.find((file) => file && existsSync(file));
if (!browser) {
  throw new Error('No Edge or Chrome found. Set BROWSER to its path.');
}
const temp = mkdtempSync(path.join(os.tmpdir(), 'owlofi-icons-'));
try {
  for (const [file, { width, height, art }] of Object.entries(IMAGES)) {
    const name = path.basename(file);
    const page = path.join(temp, `${name}.html`);
    writeFileSync(
      page,
      `<style>body{margin:0}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${art}</svg>`
    );
    execFileSync(
      browser,
      [
        '--headless',
        '--disable-gpu',
        '--hide-scrollbars',
        '--force-device-scale-factor=1',
        '--default-background-color=00000000',
        `--user-data-dir=${path.join(temp, 'profile')}`,
        `--window-size=${width},${height}`,
        `--screenshot=${file}`,
        pathToFileURL(page).href,
      ],
      { stdio: 'ignore' }
    );
    console.log(`Drew ${name}`);
  }
} finally {
  rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
}
