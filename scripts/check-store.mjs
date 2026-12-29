/** Checks the Google Play texts and pictures before they are uploaded. */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const LISTING = path.join(ROOT, 'store', 'listing', 'en-US');
const problems = [];
const read = (...parts) => readFileSync(path.join(...parts), 'utf8').trim();

const TEXTS = {
  'title.txt': 30,
  'short-description.txt': 80,
  'full-description.txt': 4000,
  'release-notes.txt': 500,
};
// PROJECT.md: no medical promises and nothing invented.
const PROMISES =
  /\b(cures?|treats?|heals?|therapy|clinically|proven|insomnia|anxiety|depression|lonel\w+|doctors?|stud(y|ies)|users love|million)\b/i;
// Google Play: no rankings, prices or calls to action up front.
const PUSHY =
  /\b(best|top|new|free|discount|sale|popular|download|install|try now|play now)\b|#1|!|%/i;

for (const [name, limit] of Object.entries(TEXTS)) {
  const text = read(LISTING, name);
  if (text.length === 0 || text.length > limit) {
    problems.push(`${name}: ${text.length} characters, the limit is ${limit}`);
  }
  const promise = text.match(PROMISES);
  if (promise) {
    problems.push(`${name}: "${promise[0]}" promises too much`);
  }
  if (name === 'title.txt' || name === 'short-description.txt') {
    const pushy = text.match(PUSHY);
    if (pushy) {
      problems.push(`${name}: Google Play does not allow "${pushy[0]}" here`);
    }
  }
}

/** Width and height, and whether there is transparency. */
function readPng(file) {
  const png = readFileSync(file);
  return {
    width: png.readUInt32BE(16),
    height: png.readUInt32BE(20),
    alpha: png[25] === 4 || png[25] === 6,
    size: png.length,
  };
}
const picture = (name, width, height) => {
  const file = path.join(LISTING, name);
  if (!existsSync(file)) {
    problems.push(`${name} is missing. Run node scripts/make-icons.mjs`);
    return null;
  }
  const png = readPng(file);
  if (png.width !== width || png.height !== height) {
    problems.push(`${name}: ${png.width}x${png.height}, not ${width}x${height}`);
  }
  return png;
};
if ((picture('icon.png', 512, 512)?.size ?? 0) > 1024 * 1024) {
  problems.push('icon.png is larger than 1 MB');
}
if (picture('feature-graphic.png', 1024, 500)?.alpha) {
  problems.push('feature-graphic.png must not have transparency');
}
const shots = path.join(LISTING, 'screenshots');
const names = existsSync(shots) ? readdirSync(shots) : [];
if (names.length < 2 || names.length > 8) {
  problems.push(`${names.length} screenshots, Google Play takes 2 to 8`);
}
for (const name of names) {
  const { width, height } = readPng(path.join(shots, name));
  const [short, long] = [width, height].sort((a, b) => a - b);
  if (short < 320 || long > 3840 || long > short * 2.3) {
    problems.push(`screenshots/${name}: ${width}x${height} is not accepted`);
  }
}

if (!/SUPPORT_EMAIL: string = '[^'@\s]+@[^'@\s]+'/.test(read(ROOT, 'src/contact.ts'))) {
  problems.push('src/contact.ts has no contact address');
}
const blanks = read(ROOT, 'store/privacy-policy.html').match(/\[[A-Z][A-Z ]+\]/g);
if (blanks) {
  problems.push(`privacy-policy.html still has ${[...new Set(blanks)].join(', ')}`);
}
const { files } = JSON.parse(read(ROOT, 'assets/audio/manifest.json'));
const placeholders = files.filter((file) => file.placeholder).length;
if (placeholders > 0) {
  problems.push(`${placeholders} sounds are still placeholders`);
}

problems.forEach((problem) => console.error(`FAIL  ${problem}`));
console.log(
  problems.length === 0
    ? 'PASS  The store page is ready to upload.'
    : `${problems.length} thing(s) left before Google Play.`
);
process.exit(problems.length === 0 ? 0 : 1);
