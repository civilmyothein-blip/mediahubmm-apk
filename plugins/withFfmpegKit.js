// FFmpegKit fix for APK v1.1.0.
//
// Two problems broke the 2026-12-26 build:
// 1. com.arthenica:ffmpeg-kit-*:6.0-2 was removed from Maven Central when
//    FFmpegKit retired, so Gradle cannot resolve it at all.
// 2. The old version of this plugin tried to insert ffmpegKitPackage into
//    an `ext {` block, but the generated android/build.gradle has no such
//    block, so the package silently stayed at the default "https" variant
//    (no libass, no libx264) instead of "full-gpl".
//
// Fix: substitute every com.arthenica ffmpeg-kit variant with the
// maintained community fork's full-gpl artifact on Maven Central
// (dev.ffmpegkit-maintained, same com.arthenica.ffmpegkit Java API,
// libass subtitles + libx264 included), and set ffmpegKitPackage directly.
const { withProjectBuildGradle } = require("@expo/config-plugins");

const FORK_ARTIFACT = "dev.ffmpegkit-maintained:ffmpeg-kit-full-gpl:6.0.3";
const VARIANTS = [
  "min",
  "min-gpl",
  "https",
  "https-gpl",
  "audio",
  "video",
  "full",
  "full-gpl",
];

function withFfmpegKit(config) {
  return withProjectBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes("dev.ffmpegkit-maintained")) {
      const substitutions = VARIANTS.map(
        (variant) =>
          `        substitute module("com.arthenica:ffmpeg-kit-${variant}") using module("${FORK_ARTIFACT}")`,
      ).join("\n");
      cfg.modResults.contents += [
        "",
        "// MediaHubMM: FFmpegKit retired; use maintained full-gpl fork.",
        'ext.ffmpegKitPackage = "full-gpl"',
        "allprojects {",
        "  configurations.all {",
        "    resolutionStrategy {",
        "      dependencySubstitution {",
        substitutions,
        "      }",
        "    }",
        "  }",
        "}",
        "",
      ].join("\n");
    }
    return cfg;
  });
}

module.exports = withFfmpegKit;
