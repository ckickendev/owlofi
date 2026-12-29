/**
 * Looks inside a finished .apk or .aab for keys that must not be shipped.
 *
 *   node scripts/check-release.mjs <file>           beta: no key is fine
 *   node scripts/check-release.mjs <file> --store   the .aab for Google Play
 *
 * It reads the file itself, so a stale bundle from an earlier build is caught.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { inflateRawSync } from 'node:zlib';

const END_OF_DIRECTORY = 0x06054b50;
const SIGNATURE = /^META-INF\/[^/]+\.(RSA|EC|DSA)$/;
const BUNDLE = /(^|\/)assets\/index\.android\.bundle$/;

/** Reads one file out of a zip archive, or returns null. */
export function readZipEntry(zip, pattern) {
  let end = zip.length - 22;
  while (end >= 0 && zip.readUInt32LE(end) !== END_OF_DIRECTORY) {
    end -= 1;
  }
  if (end < 0) {
    throw new Error('Not an .apk or .aab file');
  }
  let at = zip.readUInt32LE(end + 16);
  for (let i = zip.readUInt16LE(end + 10); i > 0; i -= 1) {
    const method = zip.readUInt16LE(at + 10);
    const size = zip.readUInt32LE(at + 20);
    const nameLength = zip.readUInt16LE(at + 28);
    const skip = zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
    const local = zip.readUInt32LE(at + 42);
    const name = zip.toString('utf8', at + 46, at + 46 + nameLength);
    if (pattern.test(name)) {
      const start =
        local +
        30 +
        zip.readUInt16LE(local + 26) +
        zip.readUInt16LE(local + 28);
      const data = zip.subarray(start, start + size);
      return method === 0 ? data : inflateRawSync(data);
    }
    at += 46 + nameLength + skip;
  }
  return null;
}

/** Hermes packs strings together, so a key can touch the text around it. */
export function findBundleProblems(bundle, forStore) {
  const text = bundle.toString('latin1');
  const problems = [];
  if (/test_[A-Za-z0-9]{20,}/.test(text)) {
    problems.push('A RevenueCat Test Store key is inside.');
  }
  // Asks for a digit too, or "never_ask_again" plus the next word would match.
  if (/sk_(?=[A-Za-z]*\d)[A-Za-z0-9]{20,}/.test(text)) {
    problems.push('A RevenueCat secret key is inside.');
  }
  if (forStore && !/goog_[A-Za-z0-9]{20,}/.test(text)) {
    problems.push('No Google Play key is inside, so nothing could be sold.');
  }
  return problems;
}

/** Google Play takes only bundles, and refuses the debug key. */
export function findSignatureProblems(zip) {
  const signature = readZipEntry(zip, SIGNATURE);
  if (!readZipEntry(zip, /^BundleConfig\.pb$/)) {
    return ['This is not an .aab file. Google Play needs one.'];
  }
  if (!signature) {
    return ['The file is not signed.'];
  }
  return signature.includes('Android Debug')
    ? ['It is signed with the debug key. Run scripts/make-upload-key.mjs.']
    : [];
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const file = process.argv.slice(2).find((arg) => !arg.startsWith('--'));
  if (!file) {
    console.error('Usage: node scripts/check-release.mjs <file> [--store]');
    process.exit(2);
  }
  const forStore = process.argv.includes('--store');
  const zip = readFileSync(file);
  const bundle = readZipEntry(zip, BUNDLE);
  const problems = bundle
    ? findBundleProblems(bundle, forStore)
    : ['There is no JavaScript bundle inside. Is this a debug build?'];
  if (forStore) {
    problems.push(...findSignatureProblems(zip));
  }
  problems.forEach((problem) => console.error(`FAIL  ${problem}`));
  if (problems.length === 0) {
    console.log(
      forStore
        ? 'PASS  Store key and upload signature are in place.'
        : 'PASS  No forbidden key inside.'
    );
  }
  process.exit(problems.length === 0 ? 0 : 1);
}
