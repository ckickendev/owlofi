const { withAppBuildGradle } = require('expo/config-plugins');

const MARK = 'withStoreBuild.js';

/**
 * Appended to the end, so nothing Expo writes above can override it.
 * - The version comes from app.json at build time. A new version code does not
 *   need `expo prebuild`, which would throw the native build away.
 * - Release builds are signed with the owner's upload key when it exists. It
 *   lives outside the project. Without it they keep the debug key, which is
 *   fine for a beta sent by hand and refused by Google Play.
 * - A changed .env file or key makes Gradle bundle the JavaScript again.
 */
const BLOCK = `
// Added by plugins/${MARK}
def owlofiApp = new groovy.json.JsonSlurper().parse(new File(rootDir, "../app.json")).expo
def owlofiKeyFile = new File(System.getenv("OWLOFI_UPLOAD_KEY") ?: "\${System.getProperty('user.home')}/.owlofi/upload-key.properties")
def owlofiKey = new Properties()
if (owlofiKeyFile.exists()) {
    owlofiKeyFile.withInputStream { owlofiKey.load(it) }
}
android {
    defaultConfig {
        versionCode owlofiApp.android.versionCode as Integer
        versionName owlofiApp.version as String
    }
    if (owlofiKeyFile.exists()) {
        signingConfigs {
            upload {
                storeFile new File(owlofiKeyFile.parentFile, owlofiKey.getProperty("storeFile"))
                storePassword owlofiKey.getProperty("password")
                keyAlias owlofiKey.getProperty("keyAlias")
                keyPassword owlofiKey.getProperty("password")
            }
        }
        buildTypes.release.signingConfig signingConfigs.upload
    }
}
tasks.matching { it.name.startsWith("createBundle") }.configureEach {
    inputs.files(fileTree(new File(rootDir, "..")) { include ".env*" }).withPropertyName("owlofiEnvFiles")
    inputs.property("owlofiStoreKey", System.getenv("EXPO_PUBLIC_REVENUECAT_ANDROID_KEY") ?: "")
}
`;

module.exports = (config) =>
  withAppBuildGradle(config, (mod) => {
    if (!mod.modResults.contents.includes(MARK)) {
      mod.modResults.contents += BLOCK;
    }
    return mod;
  });
