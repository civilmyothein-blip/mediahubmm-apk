# MediaHubMM — Developer / AI Handoff

## 1. Project summary

MediaHubMM is a personal-use Android/Expo application for converting movie dialogue into Myanmar-dubbed video. It is not a recap/storytelling-only app. The intended workflow is:

1. Pick a movie/video file.
2. Transcribe dialogue with timestamps.
3. Translate each dialogue line into Myanmar.
4. Generate Myanmar voice tracks with Edge TTS (free, no provider API key) or optional offline/Gemini providers.
5. Preview and edit Myanmar subtitle position, font, size, and original-subtitle blur.
6. Render a final MP4 with Myanmar subtitle burn-in and timed Myanmar audio.
7. Download the final MP4.

The project is intended for personal APK use and Web Preview, not Play Store release.

## 2. Current repository and deployment

- Local project: `/home/ubuntu/mediahubmm`
- Branch: `main`
- Canonical remote: Manus-managed Git repository
- Latest checkpoint: `22e5c54239603b858f6d5dd84b3b7cdeefd8ab53`
- Latest published version: `22e5c54239603b858f6d5dd84b3b7cdeefd8ab53`
- Published/API domain: `https://mediahubmm-nloxreav.manus.space`
- Expo SDK: 58
- Node target in Docker: Node 22 Bookworm Slim
- Package manager: pnpm 9.12.0

The exact user video used in the reported failure was not included in the workspace; only screenshots were available. Therefore, the latest 11-line result has not been independently reproduced with that exact source video.

Do not claim that an APK was built or installed unless a real Android Personal Use APK artifact has been produced and tested. Native APK builds are performed from the Manus Dashboard, not by running a release build inside this sandbox.

## 3. Stack

- Expo Router / React Native / TypeScript / NativeWind
- Expo SDK 58
- Express API server
- Drizzle ORM / MySQL integration
- FFmpeg for media extraction, WAV conversion, subtitle burn-in, and video rendering
- Python `edge-tts` for Edge Myanmar voices
- Optional `espeak-ng` offline voice path
- Manus storage helpers for audio/video objects and signed URLs
- Manus/Forge API environment for transcription and translation

## 4. Important files

### Client

- `app/dialogue-dubbing.tsx` — primary movie dialogue workflow, UI state, voice generation, preview controls, render button, progress display.
- `lib/media.ts` — client API calls, Android multipart upload, voice-over requests, render upload, durable API-origin headers.
- `constants/oauth.ts` — API base URL selection. Native APKs use the durable API URL; Web Preview derives the current API host.
- `app.config.ts` — MediaHubMM app identity, bundle/package IDs, icon, Expo plugins, runtime API configuration.

### Server

- `server/_core/index.ts` — Express routes, upload validation, status/error mapping.
- `server/media.ts` — transcription, translation, Edge/offline/Gemini speech synthesis, retries, WAV storage, inline audio fallback.
- `server/render.ts` — FFmpeg renderer, audio fetching, subtitle burn-in, original subtitle blur, output storage.
- `server/_core/cors.ts` — allowed Web Preview origins and durable native API origin.
- `server/storage.ts` — storage put/sign helpers.
- `Dockerfile` — production image, FFmpeg, fonts, Python Edge TTS setup, espeak-ng.

### Documentation / checks

- `APK_SMOKE_TEST_CHECKLIST.md` — Android installation and workflow smoke-test checklist.
- `TODO.md` — project TODO/progress state.
- `plan.md` — original project plan.
- `STUDIO99_REFERENCE_AUDIT.md` — reference/audit notes.
- `tests/cors.test.ts` — CORS behavior tests.
- `tests/auth.logout.test.ts` — auth test.

## 5. API routes

### `GET /api/health`

Health check. Expected response:

```json
{"ok":true,"timestamp":0}
```

### `POST /api/media/transcribe`

Multipart upload field: `file`.

Accepts video/audio. The server first tries direct transcription and, for video failures, extracts mono 16 kHz WAV with FFmpeg and retries.

### `POST /api/media/translate-dialogue`

JSON body:

```json
{
  "segments": [
    {"id": 1, "start": 0.0, "end": 2.5, "text": "Hello"}
  ]
}
```

Returns translated segments with `id`, `start`, `end`, `original`, and `myanmar`.

### `POST /api/media/voiceover`

JSON body:

```json
{
  "text": "မြန်မာစကားပြောစာသား",
  "style": "natural movie dialogue",
  "voice": "my-MM-NilarNeural",
  "provider": "edge"
}
```

Providers:

- `edge`: `my-MM-NilarNeural` or `my-MM-ThihaNeural`; no provider API key; Internet required.
- `offline`: local `espeak-ng` Myanmar voice only if installed/available.
- `gemini`: optional and quota/key dependent; not the recommended free path.

Edge path retries twice, cleans control characters, converts MP3 to WAV with FFmpeg, then stores/signs the WAV. If storage/signing fails, the server returns an inline `audioDataUrl` fallback.

### `POST /api/media/render-dubbed`

Multipart fields:

- `file`: source video
- `segments`: JSON string containing dialogue segments and generated audio fields
- `subtitleOptions`: JSON string

The renderer fetches `audioDataUrl`, `audioUrl`, or signs `storageKey`, then mixes timed audio and burns Myanmar subtitles into the final MP4.

## 6. Current implementation decisions

### Voice generation

`app/dialogue-dubbing.tsx` uses a helper named `generateMissingVoiceTracks`.

- It generates at most two lines concurrently to reduce the old one-line-at-a-time delay without aggressively triggering Edge throttling.
- It skips lines that already have `audioUrl`, `audioDataUrl`, or `storageKey`.
- Progress is based on the total number of dialogue lines and actual audio fields, not only the transient React `state` label.
- If a line still has the Myanmar translation placeholder (`စောင့်နေ`) or an empty translation, it now reports the exact line IDs instead of falsely reporting success.
- A final render attempt can generate missing audio lines before calling the render endpoint.

### Final render readiness

The renderer no longer relies only on `state === "voiced"`. It uses actual audio fields. The latest count fix is intended to prevent the observed case where 11 dialogue lines incorrectly displayed `10/10` and then blocked final rendering.

### Native API origin

Native requests use the durable API host from `constants/oauth.ts`. `lib/media.ts` adds the durable API origin to native JSON/render requests. `server/_core/cors.ts` allows the durable API origin.

A previous diagnostic showed:

- Preview API Edge voice request: HTTP 200 with a valid `audioUrl`.
- Direct published API request without a suitable origin: HTTP 403 / proxy 1010 or `origin_not_allowed`.

This indicates that Edge TTS itself was working and the earlier APK failure involved the native-to-durable-API origin/security path.

### Scrolling / touch warning

The screen-level `ScrollView` was replaced with a single-item `FlatList`. Subtitle dragging uses `PanResponder`, and termination is allowed so the parent list can take over touch handling. This was intended to remove:

> ScrollView doesn't take rejection well - scrolls anyway

## 7. Recent checkpoint history

- `6a538d1` — Edge voice-over retries/control-character cleanup/inline audio fallback.
- `3076440` — render readiness based on audio fields instead of only transient state.
- `7d78bce` — allow parent scrolling to terminate subtitle drag responder.
- `e4b82b9` — native durable API origin/CORS changes for APK requests.
- `c873d63` — bounded two-at-a-time voice generation and skip already-generated tracks.
- `cf35971` — final render self-heals missing voice tracks.
- `50991e4` — replace screen `ScrollView` with `FlatList`.
- `22e5c54` — correct total-line voice progress and untranslated-line handling.

## 8. Local setup

From the project directory:

```bash
cd /home/ubuntu/mediahubmm
pnpm install
pnpm check
pnpm lint
pnpm build
pnpm test
```

Development scripts:

```bash
pnpm dev:server
pnpm dev:metro
# or, where appropriate for local development:
pnpm dev
```

Production server build/start:

```bash
pnpm build
pnpm start
```

Database command, only when the project environment and migrations require it:

```bash
pnpm db:push
```

Required runtime environment is supplied by the Manus/WebDev environment. Do not commit `.env` files, API keys, storage credentials, or database credentials.

## 9. Validation checklist for the next developer

1. Run `git status` and confirm the working tree is clean.
2. Run `pnpm check`, `pnpm lint`, `pnpm build`, and `pnpm test`.
3. Use a short 10–30 second MP4 with at least 3 clearly spoken dialogue lines.
4. Verify scan returns the expected number of lines.
5. Verify translation returns exactly the same number of line IDs.
6. Verify voice progress denominator equals the total dialogue count, including already-voiced lines.
7. Verify a partially completed voice run resumes without regenerating completed lines.
8. Verify final render begins when all audio fields exist even if `state` labels are stale.
9. Verify an untranslated placeholder line produces an explicit line ID error, not a false success.
10. Verify the final MP4 URL downloads and the output contains timed Myanmar audio and burned-in subtitles.
11. Test both Web Preview and a newly built Android APK. A Web Preview result does not prove native APK behavior.
12. Record the exact source video, device model, Android version, checkpoint SHA, and final result.

## 10. Known limitations / open work

- The exact user-reported 11-line video was not present in the workspace, so it has not been independently replayed end-to-end.
- The latest code was typechecked/linted/server-built, but that is not equivalent to a real device render test.
- An Android Personal Use APK artifact was not produced in this session. Build it from the Dashboard using the latest checkpoint before claiming native verification.
- Edge TTS requires Internet access. The offline provider depends on a Myanmar voice model that may not be installed.
- Long movies may exceed practical upload, transcription, or render time. Use a short test clip first.
- Do not treat a “voice tracks ready” notice alone as evidence of a final MP4; inspect audio fields and final render/download.
- The current APK smoke checklist contains some older labels and should be reconciled with the current Edge Nilar/Thiha dialogue workflow before formal sign-off.

## 11. Handoff instructions for another AI/developer

Start by reading this file, `app/dialogue-dubbing.tsx`, `lib/media.ts`, `server/media.ts`, `server/render.ts`, and `server/_core/index.ts`.

Do not immediately add another workaround. First reproduce the exact failing path with a short known test clip, capture the line count, actual line IDs, audio fields, API status, and render error. Then make the smallest change, run the checks above, and test both Web Preview and a fresh APK when native code changes are involved.

Never expose or copy secrets into the repository. Never claim “fixed” or “APK tested” without evidence from the relevant execution surface.
