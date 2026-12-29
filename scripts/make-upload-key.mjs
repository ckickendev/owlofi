/**
 * Makes the key that proves to Google Play that a build comes from you.
 * It is written to your home folder, never into the project.
 *
 *   node scripts/make-upload-key.mjs
 *
 * Needs `keytool`, which comes with the JDK.
 */
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const settings =
  process.env.OWLOFI_UPLOAD_KEY ??
  path.join(os.homedir(), '.owlofi', 'upload-key.properties');
const folder = path.dirname(settings);
const keystore = path.join(folder, 'upload-key.jks');
const ALIAS = 'owlofi-upload';

if (existsSync(settings) || existsSync(keystore)) {
  console.error(`There is already a key in ${folder}. Nothing was changed.`);
  process.exit(1);
}

const password = randomBytes(24).toString('hex');
const env = { ...process.env, OWLOFI_KEY_PASSWORD: password };
const keytool = process.env.JAVA_HOME
  ? path.join(process.env.JAVA_HOME, 'bin', 'keytool')
  : 'keytool';

mkdirSync(folder, { recursive: true });
execFileSync(
  keytool,
  [
    '-genkeypair',
    ...['-keystore', keystore],
    ...['-storetype', 'PKCS12'],
    ...['-storepass:env', 'OWLOFI_KEY_PASSWORD'],
    ...['-alias', ALIAS],
    ...['-keyalg', 'RSA', '-keysize', '4096', '-validity', '10950'],
    ...['-dname', 'CN=Owlofi upload key'],
  ],
  { env, stdio: ['ignore', 'ignore', 'inherit'] }
);
writeFileSync(
  settings,
  `storeFile=upload-key.jks\nkeyAlias=${ALIAS}\npassword=${password}\n`,
  { mode: 0o600 }
);

console.log(`The upload key is ready in ${folder}

Back it up now:
  1. Copy BOTH files (upload-key.jks and upload-key.properties) to a password
     manager or an encrypted USB stick. The second one holds the password.
  2. Do not send them by chat or email, and do not put them in git.

If you lose them, Google can accept a new upload key, but you cannot publish
updates until that is done.`);
