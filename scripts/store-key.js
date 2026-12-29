/** Shared by app.config.js and scripts/check-release.mjs. */
const NAMES = [
  'EXPO_PUBLIC_REVENUECAT_ANDROID_KEY',
  'EXPO_PUBLIC_REVENUECAT_IOS_KEY',
];

/** Returns what is wrong with a key, or null when it may be used. */
function findKeyProblem(name, value, release) {
  const key = (value ?? '').trim();
  if (key === '') {
    return null;
  }
  if (/^sk_/.test(key)) {
    return `${name} holds a secret key. Only public SDK keys may be in the app.`;
  }
  if (/^test_/.test(key)) {
    return release
      ? `${name} holds a Test Store key. A release build with it crashes and sells nothing.`
      : null;
  }
  const prefix = name.includes('_IOS_') ? 'appl_' : 'goog_';
  return new RegExp(`^${prefix}\\w+$`).test(key)
    ? null
    : `${name} should start with ${prefix} (or test_ during development).`;
}

module.exports = { NAMES, findKeyProblem };
