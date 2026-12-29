const { NAMES, findKeyProblem } = require('./scripts/store-key');

/**
 * Settings live in app.json. This only refuses to bundle with a key that must
 * not be shipped: every bundle, from Gradle or from EAS, reads this file.
 */
module.exports = ({ config }) => {
  const release = process.env.NODE_ENV === 'production';
  for (const name of NAMES) {
    const problem = findKeyProblem(name, process.env[name], release);
    if (problem) {
      throw new Error(`[Owlofi] ${problem}`);
    }
  }
  return config;
};
