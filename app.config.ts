import "./scripts/load-env.js";
import type { ExpoConfig } from "expo/config";

const rawBundleId = "space.manus.mediahubmm.t261029660115625";
const bundleId = rawBundleId.replace(/[-_]/g, ".").replace(/[^a-zA-Z0-9.]/g, "").replace(/\.+/g, ".").replace(/^\.+|\.+$/g, "").toLowerCase().split(".").map((segment) => /^[a-zA-Z]/.test(segment) ? segment : `x${segment}`).join(".") || "space.manus.app";
const timestamp = bundleId.split(".").pop()?.replace(/^t/, "") ?? "";
const schemeFromBundleId = `manus${timestamp}`;

const env = { appName: "MediaHubMM", appSlug: "mediahubmm", logoUrl: "https://files.manuscdn.com/user_upload_by_module/session_file/310519664105201371/CBPXvkcBFzrTolvC.png", scheme: schemeFromBundleId, iosBundleId: bundleId, androidPackage: bundleId };
const durableApiBaseUrl = process.env.MEDIAHUBMM_API_BASE_URL ?? "https://mediahubmm-nloxreav.manus.space";
const apiBaseUrl = process.env.APP_ENV === "development" ? process.env.EXPO_PUBLIC_API_BASE_URL ?? durableApiBaseUrl : durableApiBaseUrl;
const publicRuntime = { oauthPortalUrl: process.env.MANUS_OAUTH_PORTAL_URL ?? process.env.VITE_OAUTH_PORTAL_URL ?? process.env.EXPO_PUBLIC_OAUTH_PORTAL_URL ?? "", oauthServerUrl: process.env.MANUS_OAUTH_API_URL ?? process.env.OAUTH_SERVER_URL ?? process.env.EXPO_PUBLIC_OAUTH_SERVER_URL ?? "", appId: process.env.MANUS_PROJECT_ID ?? process.env.VITE_APP_ID ?? process.env.EXPO_PUBLIC_APP_ID ?? "", apiBaseUrl };

const config: ExpoConfig = { name: env.appName, slug: env.appSlug, version: "2.0.0", extra: { ...publicRuntime, eas: { projectId: "a99c76c7-4f85-4013-91c3-eed1030e1f6a" } }, orientation: "portrait", icon: "./assets/images/icon.png", scheme: env.scheme, userInterfaceStyle: "dark", ios: { supportsTablet: true, bundleIdentifier: env.iosBundleId, infoPlist: { ITSAppUsesNonExemptEncryption: false } }, android: { adaptiveIcon: { backgroundColor: "#101114", foregroundImage: "./assets/images/android-icon-foreground.png", backgroundImage: "./assets/images/android-icon-background.png", monochromeImage: "./assets/images/android-icon-monochrome.png" }, predictiveBackGestureEnabled: false, package: env.androidPackage, permissions: ["POST_NOTIFICATIONS"], intentFilters: [{ action: "VIEW", autoVerify: true, data: [{ scheme: env.scheme, host: "*" }], category: ["BROWSABLE", "DEFAULT"] }] }, web: { bundler: "metro", output: "static", favicon: "./assets/images/favicon.png" }, plugins: ["./plugins/withFfmpegKit.js", "expo-asset", "expo-router", ["expo-image-picker", { photosPermission: "MediaHubMM needs access to your videos." }], ["expo-audio", { microphonePermission: "Allow $(PRODUCT_NAME) to access your microphone." }], ["expo-video", { supportsBackgroundPlayback: true, supportsPictureInPicture: true }], ["expo-splash-screen", { image: "./assets/images/splash-icon.png", imageWidth: 200, resizeMode: "contain", backgroundColor: "#101114", dark: { backgroundColor: "#101114" } }], ["expo-build-properties", { android: { buildArchs: ["armeabi-v7a", "arm64-v8a"], minSdkVersion: 24 } }]], experiments: { typedRoutes: true, reactCompiler: true } };

export default config;
