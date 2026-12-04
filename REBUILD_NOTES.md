# MediaHubMM 2.0 — Rebuild & Verification Notes

## What was checked

- Android/Expo application source and Expo Router screens.
- API client and server media endpoints.
- Dialogue dubbing flow, voice generation, subtitle options, and final MP4 render path.
- Existing APK smoke-test checklist and project handoff notes.

## Project identity

- App: `MediaHubMM`
- Expo SDK: 58
- React Native: 0.88.1
- Android package: `space.manus.mediahubmm.t261029660115625`
- App version: `2.0.0`
- Production API configured in `app.config.ts`: `https://mediahubmm-nloxreav.manus.space`

## Feature status from source inspection

### Implemented server-backed workflows

- Video/audio upload and transcription: `POST /api/media/transcribe`
- Timestamped dialogue translation: `POST /api/media/translate-dialogue`
- Myanmar speech generation: `POST /api/media/voiceover`
- Dialogue audio mixing, Myanmar subtitle burn-in, and final MP4 render: `POST /api/media/render-dubbed`
- Recap generation and project persistence through tRPC/Drizzle integration.

### UI/prototype workflows — do not describe as complete exports

- Subtitle Studio standalone export
- Long Video to Shorts extraction/export
- Story Motion full AI scene/video generation

These screens are present, but source inspection shows prototype controls/status UI rather than complete end-to-end export implementations.

## Required backend conditions

- Production API host must be deployed and reachable from the Android device.
- Server environment must contain the required managed transcription/translation credentials and storage configuration.
- FFmpeg and the Myanmar-capable font used by the renderer must be installed in the server image.
- Edge TTS requires internet access. Offline speech requires a Myanmar voice model on the server. Gemini is optional and requires its own configured key/quota.
- Upload endpoint currently accepts up to 500 MB; long videos may still exceed practical processing time or infrastructure limits.
- Never put API keys, database credentials, or storage secrets in the mobile app or repository.

## Validation commands

Run from the project root in an environment with network access and pnpm 9.12.0:

```bash
pnpm install --frozen-lockfile
pnpm check
pnpm lint
pnpm build
pnpm test
```

## Android APK build and acceptance

The repository handoff identifies the Manus Dashboard as the intended native Personal Use APK build surface. Build from the accepted/latest checkpoint there, then install the generated APK on a physical Android device. A TypeScript check, web preview, or server build is not proof of a working APK.

Use `APK_SMOKE_TEST_CHECKLIST.md` for acceptance. At minimum verify cold launch, navigation, media permissions, a short 10–30 second MP4, transcript line count, Myanmar translation, voice generation/resume, final MP4 render, download/playback, project persistence, and failure handling.

## Verification status for this handoff

- Source archive extracted and inspected.
- App version bumped to 2.0.0 and the APK checklist reconciled with the current dialogue-render implementation and prototype limitations.
- Dependency installation and automated checks were not run in this environment: pnpm 9.12.0 was not available locally and Corepack could not download it because registry network access failed.
- No Android APK was generated or installed in this environment. Do not mark native acceptance as passed until a fresh APK is built and device-tested.
