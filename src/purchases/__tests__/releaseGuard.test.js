/* global __dirname, Buffer, jest, describe, it, expect, beforeAll, afterAll */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = path.resolve(__dirname, '../../..');
const { findKeyProblem } = jest.requireActual(
  '../../../scripts/store-key'
);

/** A zip with uncompressed files, enough to look like an .apk or .aab. */
function zipOf(files) {
  const parts = [];
  const directory = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const label = Buffer.from(name);
    const data = Buffer.from(text, 'latin1');
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(label.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt16LE(label.length, 28);
    central.writeUInt32LE(offset, 42);
    parts.push(local, label, data);
    directory.push(central, label);
    offset += 30 + label.length + data.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, ...directory, end]);
}

describe('keys that must not be shipped', () => {
  const NAME = 'EXPO_PUBLIC_REVENUECAT_ANDROID_KEY';
  let dir = '';
  beforeAll(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'owlofi-'));
  });
  afterAll(() => rmSync(dir, { recursive: true }));

  const check = (files, flags) => {
    const file = path.join(dir, 'app.zip');
    writeFileSync(file, zipOf(files));
    try {
      execFileSync(
        process.execPath,
        [path.join(root, 'scripts/check-release.mjs'), file, ...flags],
        { stdio: 'pipe' }
      );
      return 0;
    } catch (error) {
      return error.status;
    }
  };

  it('stops a release bundle with a Test Store key', () => {
    expect(findKeyProblem(NAME, 'test_abc', true)).toContain('Test Store');
    expect(findKeyProblem(NAME, 'test_abc', false)).toBeNull();
    expect(findKeyProblem(NAME, 'sk_abc', false)).toContain('secret');
    expect(findKeyProblem(NAME, 'appl_abc', true)).toContain('goog_');
    expect(findKeyProblem(NAME, 'goog_abc', true)).toBeNull();
    expect(findKeyProblem(NAME, undefined, true)).toBeNull();
  });

  it.each([
    ['a clean beta', 'hello', [], 0],
    ['a Test Store key', `xxtest_${'a'.repeat(28)}yy`, [], 1],
    ['a secret key', `sk_${'a1'.repeat(14)}`, [], 1],
    ['words that touch', 'never_ask_againlinePropsHasChanged', [], 0],
    ['a store build without a key', 'hello', ['--store'], 1],
  ])('checks a finished app: %s', (_name, bundle, flags, exit) => {
    expect(check({ 'assets/index.android.bundle': bundle }, flags)).toBe(exit);
  });

  it.each([
    ['signed with the upload key', 'CN=Owlofi upload key', 0],
    ['signed with the debug key', 'CN=Android Debug', 1],
    ['not signed', null, 1],
  ])('checks a bundle for Google Play: %s', (_name, signature, exit) => {
    const files = {
      'base/assets/index.android.bundle': `goog_${'a'.repeat(28)}`,
      'BundleConfig.pb': '',
      ...(signature ? { 'META-INF/KEY.RSA': signature } : {}),
    };
    expect(check(files, ['--store'])).toBe(exit);
  });
});
