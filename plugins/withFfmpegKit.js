// FFmpegKit: the default "https" package has no libass (ASS subtitle
// burn-in) and no libx264, so select "full-gpl" for Android builds.
// Expo prebuild regenerates android/, so this must be a config plugin
// rather than a hand edit of android/build.gradle.
const { withProjectBuildGradle } = require("@expo/config-plugins");

function withFfmpegKit(config) {
  return withProjectBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes("ffmpegKitPackage")) {
      cfg.modResults.contents = cfg.modResults.contents.replace(
        /ext\s*\{/,
        'ext {\n        ffmpegKitPackage = "full-gpl"',
      );
    }
    return cfg;
  });
}

module.exports = withFfmpegKit;
