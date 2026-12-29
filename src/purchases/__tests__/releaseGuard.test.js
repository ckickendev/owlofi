/* global __dirname, Buffer, jest, describe, it, expect, beforeAll, afterAll */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = path.resolve(__dirname, '../../..');
const { findKeyProblem } = jest.requireActual(
  '../../../scripts/store-key'
);

/** A zip with one uncompressed file, enough to look like an .apk. */
function zipOf(name, text) {
  const data = Buffer.from(text, 'latin1');
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(name.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt32LE(data.length, 20);
  central.writeUInt16LE(name.length, 28);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(30 + name.length + data.length, 16);
  const label = Buffer.from(name);
  return Buffer.concat([local, label, data, central, label, end]);
}

describe('keys that must not be shipped', () => {
  const NAME = 'EXPO_PUBLIC_REVENUECAT_ANDROID_KEY';
  let dir = '';
  beforeAll(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'owlofi-'));
  });
  afterAll(() => rmSync(dir, { recursive: true }));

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
    ['a store build', `goog_${'a'.repeat(28)}`, ['--store'], 0],
  ])('checks a finished app: %s', (_name, bundle, flags, exit) => {
    const file = path.join(dir, 'app.apk');
    writeFileSync(file, zipOf('assets/index.android.bundle', bundle));
    let code = 0;
    try {
      execFileSync(
        process.execPath,
        [path.join(root, 'scripts/check-release.mjs'), file, ...flags],
        { stdio: 'pipe' }
      );
    } catch (error) {
      code = error.status;
    }
    expect(code).toBe(exit);
  });
});
