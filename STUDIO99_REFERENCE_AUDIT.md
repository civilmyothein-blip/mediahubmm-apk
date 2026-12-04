# Studio99 Reference Audit for MediaHubMM

## Scope

The supplied file `com.recapboxx.studio99.apk` was inspected as a product reference only. The audit did not install, modify, re-sign, or copy code from the APK. The APK is a Flutter Android package with a 12 MB archive size.

## Observed reference signals

Static package inspection shows Flutter assets for Myanmar fonts, voice presets, story-style images, and web AI provider logos. The package contains AndroidX/Kotlin/Flutter runtime components and local voice-related assets. These observations indicate a creator-oriented media workflow with Myanmar text and voice support, but static APK inspection cannot prove every runtime screen or service behavior.

## MediaHubMM direction derived from the reference

MediaHubMM is now being reoriented from a recap-first product to a movie-dialogue dubbing studio. The primary workflow is:

1. Choose a movie or video.
2. Transcribe speech into timestamped dialogue lines.
3. Translate each line into natural spoken Myanmar.
4. Edit each Myanmar line before generation.
5. Choose a studio voice and generate per-line Myanmar audio.
6. Keep the original timing and hand off the tracks to a native renderer for original-dialogue ducking, sync, subtitle writing, and final video export.

The current implementation uses MediaHubMM's own UI, server endpoints, and branding. It does not copy Studio99's code, logo, proprietary assets, or bundled voice files.

## Implemented in this checkpoint

- A new `Dialogue Dubbing` primary creator route.
- Movie/video picker and managed timestamped transcription.
- Managed server-side dialogue translation endpoint with line IDs and timestamps preserved.
- Editable Myanmar dialogue timeline.
- Per-line Myanmar AI voice generation using selectable studio voices.
- Per-line audio preview handoff.
- Explicit native-renderer status instead of claiming a final dubbed video before muxing exists.

## Remaining native renderer

The next implementation phase must upload or reference the source video and generated audio tracks, duck or remove the original dialogue, place each Myanmar track at its source timestamps, write an SRT/VTT file, render a final MP4, and provide a downloadable result. That phase should be verified with a short, user-authorized test clip before being marked complete.
