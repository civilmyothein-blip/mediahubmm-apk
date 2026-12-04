# MediaHubMM Implementation Plan

## Product scope
MediaHubMM is a private-use Android app, not a Play Store release. Its primary purpose is to turn movie dialogue into editable Myanmar translations, per-line Myanmar AI voice tracks, and a timing-synced downloadable dubbed MP4. Recap, subtitle, short-clip, and story tools remain secondary creator workflows. The implementation prioritizes a working mobile-first dialogue pipeline with real server-side transcription, translation, speech, and FFmpeg rendering boundaries.

Required first-release workflows:

- Home dashboard with recent projects and quick actions.
- Dialogue Dubbing Studio: choose a movie, transcribe timestamped dialogue, translate each line into editable Myanmar, select a voice, and generate per-line Myanmar audio tracks.
- Dubbing export: retain timestamps and audio results, duck original dialogue, burn Myanmar subtitles, and return a downloadable final video.
- New Recap: choose a video, create a Myanmar recap script, and review/edit the generated script as a secondary workflow.
- Subtitle Studio: generate Myanmar captions, preview styling, and export a subtitle file path/record.
- Voice-over: prepare narration from the recap script and show voice/timing status.
- Long to Short: create short-clip project records from a source video with editable duration/format settings.
- Story Motion: create a scene-based story from a prompt, with narration/script placeholders and generated scene cards.
- Projects: browse, reopen, rename, and delete app-level project records.

The initial UI uses local video selection, timestamped dialogue editing, provider-backed translation/TTS, a server-side FFmpeg renderer, and clear render-job states. The app never claims a final video before a signed MP4 URL exists.

## Architecture

- Expo Router / React Native / TypeScript / NativeWind remain the fixed mobile stack.
- React Native screens own navigation, local selection state, previews, loading states, and editable script/subtitle forms.
- The Express server owns authenticated AI boundaries, project CRUD, and future media-job orchestration.
- The Express server owns FFmpeg rendering, including subtitle generation, Myanmar subtitle burn-in, source-audio ducking, timed voice mixing, MP4 encoding, and signed delivery.
- Drizzle/MySQL stores users, projects, source media metadata, recap scripts, subtitle jobs, voice-over jobs, and story scenes.
- Media uploads use private storage keys and server-issued signed URLs; credentials never enter the native bundle.
- AI requests use the managed server-side LLM boundary. Speech transcription uses the managed transcription contract when a media file is available.

## Project structure

- `app/(tabs)/index.tsx`: dashboard and quick actions.
- `app/(tabs)/create.tsx`: creation hub and workflow cards.
- `app/(tabs)/projects.tsx`: persisted project list.
- `app/(tabs)/settings.tsx`: app settings and capability notes.
- `app/dialogue-dubbing.tsx`: primary movie dialogue transcription, Myanmar translation, per-line TTS, and render handoff screen.
- `app/recap.tsx`, `app/subtitles.tsx`, `app/voiceover.tsx`, `app/shorts.tsx`, `app/story-motion.tsx`: secondary focused workflow screens.
- `components/mediahub/`: reusable cards, badges, fields, progress states, and script editor.
- `server/routers.ts`: tRPC procedures for project and AI-job operations.
- `drizzle/schema.ts`: additive application tables and types.
- `lib/`: client API/query helpers and MediaHubMM design tokens.

## Design direction

Three candidate styles were considered:

- Neon Cinema Console (0.04): deep charcoal, projector red, cyan status accents, dense creator-tool panels.
- Warm Storyboard Atelier (0.07): parchment, amber, ink, editorial cards, slower narrative feel.
- Quiet Creator OS (0.09): pale neutral surfaces, cobalt accents, minimal utility-first controls.

Chosen style: **Neon Cinema Console**.

- Design movement: contemporary dark creator studio with cinematic red illumination and restrained glass-like surfaces.
- Core principles: obvious next action, strong hierarchy, legible Myanmar text, and visible job progress.
- Color philosophy: charcoal backgrounds keep attention on content; projector red marks creation actions; cyan is reserved for successful AI/output states.
- Layout paradigm: a vertical dashboard spine with an offset hero card, horizontal quick-action rail, and stacked project history rather than a centered grid.
- Signature elements: red “REC” pulse mark, rounded media thumbnails with film-strip metadata, and a small AI status pill on every generated artifact.
- Interaction philosophy: every action should show what will be produced, how long it may take, and whether it can be edited afterward.
- Animation: short opacity/translate transitions for cards; no looping decorative motion; progress indicators should remain calm and readable.
- Typography: bold compact headings paired with a high-legibility system sans for Myanmar body copy; never use tiny caption text for required actions.
- Brand essence: “မြန်မာ content creator တွေအတွက် movie-to-story studio”; focused, cinematic, approachable.
- Brand voice: direct and encouraging. Example CTAs: “Recap တစ်ခုစမယ်” and “Video ကို မြန်မာဇာတ်လမ်းအဖြစ် ပြောင်းမယ်”.
- Wordmark/logo: MEDIAHUB in a compact uppercase wordmark with a red play-frame dot and MM submark.
- Signature color: projector red `#E5484D`, supported by charcoal `#101114`, soft surface `#191B21`, cyan `#57D6D0`, and warm text `#F4F0EA`.

## Delivery workflow

1. Implement the UI shell and navigation.
2. Add schema, server procedures, and project persistence.
3. Add timestamped transcription, dialogue translation, per-line Myanmar TTS, and editable dubbing controls.
4. Add recap/subtitle/story creation states and managed AI boundary.
5. Add the native renderer for original-dialogue ducking, timing sync, SRT writing, and final video export.
6. Run diagnostics, database synchronization, typecheck, and HTTP/runtime checks.
7. Save a checkpoint to the managed canonical repository.
8. Leave Android Personal Use APK build to the Dashboard action, because release builds are not run inside the sandbox.
