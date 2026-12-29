const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

/**
 * With the default "singleTask", leaving for a banking app to approve a payment
 * cancels the purchase. RevenueCat asks for "standard" or "singleTop".
 */
module.exports = (config) =>
  withAndroidManifest(config, (mod) => {
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(
      mod.modResults
    );
    activity.$['android:launchMode'] = 'singleTop';
    return mod;
  });
