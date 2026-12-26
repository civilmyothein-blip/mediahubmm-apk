// FFmpegKit fix for APK v1.1.0.
//
// Problems that broke the 2026-12-26 builds:
// 1. com.arthenica:ffmpeg-kit-*:6.0-2 was removed from Maven Central when
//    FFmpegKit retired, so Gradle cannot resolve it at all.
// 2. The old version of this plugin tried to insert ffmpegKitPackage into
//    an `ext {` block, but the generated android/build.gradle has no such
//    block, so the package silently stayed at the default "https" variant
//    (no libass, no libx264) instead of "full-gpl".
// 3. ffmpeg-kit-react-native 6.0.2 compiles against android-33, but
//    react-android 0.88 / appcompat 1.7 require compileSdk 34+, so
//    :ffmpeg-kit-react-native:checkReleaseAarMetadata fails. Raise that
//    one subproject to compileSdk 37 (the Expo SDK 58 app value).
//
// Fix: substitute every com.arthenica ffmpeg-kit variant with the
// maintained community fork's full-gpl artifact on Maven Central
// (dev.ffmpegkit-maintained, same com.arthenica.ffmpegkit Java API,
// libass subtitles + libx264 included), set ffmpegKitPackage directly,
// raise the bridge compileSdk, and keep FFmpegKit classes from R8.
const fs = require("fs");
const path = require("path");
const {
  withProjectBuildGradle,
  withDangerousMod,
} = require("@expo/config-plugins");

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

function withFfmpegKitGradle(config) {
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
    if (!cfg.modResults.contents.includes("ffmpeg-kit-react-native-compile-sdk")) {
      cfg.modResults.contents += [
        "",
        "// MediaHubMM: ffmpeg-kit-react-native-compile-sdk 33 -> 37.",
        "allprojects { project ->",
        '  if (project.name == "ffmpeg-kit-react-native") {',
        "    project.afterEvaluate {",
        "      project.android.compileSdk = 37",
        "    }",
        "  }",
        "}",
        "",
      ].join("\n");
    }
    return cfg;
  });
}

function withFfmpegKitProguard(config) {
  return withDangerousMod(config, [
    "android",
    async (cfg) => {
      const proguardPath = path.join(
        cfg.modRequest.platformProjectRoot,
        "app",
        "proguard-rules.pro",
      );
      const rules = [
        "",
        "# MediaHubMM: keep FFmpegKit JNI/Java API from R8.",
        "-keep class com.arthenica.ffmpegkit.** { *; }",
        "-keep class com.arthenica.smartexception.** { *; }",
        "-dontwarn com.arthenica.**",
        "",
      ].join("\n");
      let existing = "";
      try {
        existing = fs.readFileSync(proguardPath, "utf8");
      } catch {
        existing = "";
      }
      if (!existing.includes("com.arthenica.ffmpegkit")) {
        fs.writeFileSync(proguardPath, existing + rules);
      }
      return cfg;
    },
  ]);
}

function withFfmpegKit(config) {
  return withFfmpegKitProguard(withFfmpegKitGradle(config));
}

module.exports = withFfmpegKit;
