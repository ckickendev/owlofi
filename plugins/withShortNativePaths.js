const { withProjectBuildGradle } = require('expo/config-plugins');

const MARK = 'configureShortCxx';
const BLOCK = `
// Added by plugins/withShortNativePaths.js: C++ builds pass the 260-character
// path limit on Windows otherwise.
subprojects { sub ->
  def ${MARK} = {
    def ext = sub.extensions.findByName("android")?.externalNativeBuild
    if (ext?.cmake != null) {
      def shortId = Integer.toString(Math.abs(sub.name.hashCode()) % 97)
      ext.cmake.buildStagingDirectory = new File(System.getProperty("user.home"), ".c/\${shortId}")
      sub.extensions.findByName("android").defaultConfig.externalNativeBuild.cmake.arguments("-DCMAKE_OBJECT_PATH_MAX=240")
    }
  }
  sub.plugins.withId("com.android.library", ${MARK})
  sub.plugins.withId("com.android.application", ${MARK})
}
`;
const BEFORE = 'apply plugin: "expo-root-project"';

module.exports = (config) =>
  withProjectBuildGradle(config, (mod) => {
    const { contents } = mod.modResults;
    if (process.platform === 'win32' && !contents.includes(MARK)) {
      if (!contents.includes(BEFORE)) {
        throw new Error('withShortNativePaths: build.gradle has changed');
      }
      mod.modResults.contents = contents.replace(
        BEFORE,
        () => `${BLOCK}\n${BEFORE}`
      );
    }
    return mod;
  });
