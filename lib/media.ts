import { Platform } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import { getApiBaseUrl } from "@/constants/oauth";

export type TranscriptSegment = { id?: number; start?: number; end?: number; text: string };
export type TranscriptResult = { text: string; language: string; duration: number | null; segments: TranscriptSegment[]; words: unknown[] };
export type DialogueTranslation = { id: number; start?: number; end?: number; original: string; myanmar: string };
export type SubtitleRenderOptions = { fontFamily: "Noto Sans Myanmar" | "DejaVu Sans" | "Liberation Sans"; fontSize: number; positionY: number; blurOriginalSubtitles: boolean; blurTop: number; blurHeight: number; blurStrength: number; preserveOriginalAudio: boolean; flipHorizontal: boolean; previewHeight: number };

function apiHeaders(contentType?: string): Record<string, string> {
  const headers: Record<string, string> = contentType ? { "Content-Type": contentType } : {};
  // Native APK requests use the durable API host. Supplying its origin keeps
  // JSON POST requests from being rejected by the deployment proxy before
  // they reach the Express CORS middleware.
  if (Platform.OS !== "web") headers.Origin = getApiBaseUrl();
  return headers;
}

export async function transcribeSelectedMedia(asset: { uri: string; fileName?: string | null; mimeType?: string | null }) {
  const mimeType = asset.mimeType?.startsWith("video/") || asset.mimeType?.startsWith("audio/") ? asset.mimeType : "video/mp4";
  const uriName = asset.uri.split(/[?#]/)[0].split("/").pop() || "";
  const rawName = asset.fileName || uriName || "movie.mp4";
  const fileName = /\.[a-z0-9]{2,5}$/i.test(rawName) ? rawName : `${rawName}.${mimeType.startsWith("audio/") ? "m4a" : "mp4"}`;
  const form = new FormData();
  if (Platform.OS === "web") {
    const blob = await fetch(asset.uri).then((response) => response.blob());
    form.append("file", blob, fileName);
  } else {
    form.append("file", { uri: asset.uri, name: fileName, type: mimeType } as unknown as Blob);
  }
  const apiBase = getApiBaseUrl();
  if (!apiBase) throw new Error("Transcription API URL မသတ်မှတ်ရသေးပါ။ Preview ကို restart လုပ်ပါ။");
  const healthController = new AbortController();
  const healthTimer = setTimeout(() => healthController.abort(), 15_000);
  try {
    const health = await fetch(`${apiBase}/api/health`, { signal: healthController.signal });
    if (!health.ok) throw new Error(`API health HTTP ${health.status}`);
  } catch {
    throw new Error(`Transcription server ကို မချိတ်ဆက်နိုင်ပါ။ API URL: ${apiBase}`);
  } finally {
    clearTimeout(healthTimer);
  }
  let raw: string;
  let status: number;
  try {
    if (Platform.OS === "web") {
      const response = await fetch(`${apiBase}/api/media/transcribe`, { method: "POST", body: form, credentials: "include" });
      raw = await response.text();
      status = response.status;
    } else {
      let uploadUri = asset.uri;
      let copiedUri: string | null = null;
      try {
        if (FileSystem.cacheDirectory) {
          copiedUri = `${FileSystem.cacheDirectory}mediahubmm-${Date.now()}-${fileName}`;
          await FileSystem.copyAsync({ from: asset.uri, to: copiedUri });
          uploadUri = copiedUri;
        }
        const result = await FileSystem.uploadAsync(`${apiBase}/api/media/transcribe`, uploadUri, { uploadType: FileSystem.FileSystemUploadType.MULTIPART, fieldName: "file", mimeType });
        raw = result.body;
        status = result.status;
      } finally {
        if (copiedUri) await FileSystem.deleteAsync(copiedUri, { idempotent: true }).catch(() => undefined);
      }
    }
  } catch {
    throw new Error(`Movie upload/transcription request မအောင်မြင်ပါ။ API URL: ${apiBase}`);
  }
  let payload: TranscriptResult & { error?: string } = {} as TranscriptResult & { error?: string };
  try { payload = JSON.parse(raw) as TranscriptResult & { error?: string }; } catch { /* the server may have returned an infrastructure HTML error */ }
  if (status < 200 || status >= 300) throw new Error(payload.error ?? `Transcription server error (${status}). API URL: ${apiBase}`);
  if (!Array.isArray(payload.segments)) throw new Error("Transcription response မမှန်ကန်ပါ။ Server ကို ပြန်စမ်းပါ။");
  return payload;
}

export async function translateDialogueSegments(segments: Array<{ id: number; start?: number; end?: number; text: string }>) {
  const response = await fetch(`${getApiBaseUrl()}/api/media/translate-dialogue`, { method: "POST", headers: apiHeaders("application/json"), credentials: "include", body: JSON.stringify({ segments }) });
  const payload = (await response.json().catch(() => ({}))) as { segments?: DialogueTranslation[]; error?: string };
  if (!response.ok) throw new Error(payload.error ?? `Dialogue translation failed (${response.status})`);
  return payload.segments ?? [];
}

export type SpeechProvider = "edge" | "offline" | "gemini";

export async function generateVoiceover(text: string, style = "natural movie dialogue", voice = "my-MM-NilarNeural", provider: SpeechProvider = "edge") {
  const response = await fetch(`${getApiBaseUrl()}/api/media/voiceover`, { method: "POST", headers: apiHeaders("application/json"), credentials: "include", body: JSON.stringify({ text, style, voice, provider }) });
  const payload = (await response.json().catch(() => ({}))) as { audioUrl?: string; audioDataUrl?: string; storageKey?: string | null; mimeType?: string; provider?: SpeechProvider; error?: string };
  if (!response.ok) throw new Error(payload.error ?? `Voice-over failed (${response.status})`);
  return payload;
}

export async function saveVoiceoverMp3(audio: { audioUrl?: string; audioDataUrl?: string }, fileName: string) {
  const safeName = fileName.replace(/[^a-z0-9._-]+/gi, "-").replace(/\.mp3$/i, "") + ".mp3";
  if (Platform.OS === "web") {
    if (!audio.audioUrl) throw new Error("ဒီ MP3 ကို Web Preview မှာ download URL မရှိသေးပါ။");
    return audio.audioUrl;
  }
  const directory = FileSystem.documentDirectory ?? FileSystem.cacheDirectory;
  if (!directory) throw new Error("MP3 သိမ်းရန် device storage path မရပါ။");
  const target = `${directory}${safeName}`;
  if (audio.audioDataUrl) {
    const base64 = audio.audioDataUrl.replace(/^data:[^;]+;base64,/, "");
    await FileSystem.writeAsStringAsync(target, base64, { encoding: FileSystem.EncodingType.Base64 });
  } else if (audio.audioUrl) {
    await FileSystem.downloadAsync(audio.audioUrl, target);
  } else {
    throw new Error("သိမ်းရန် TTS audio ဖိုင်မရှိပါ။");
  }
  return target;
}


// ---------------------------------------------------------------------------
// On-device helpers (smart-sync MP3 combine + FFmpegKit render, no server)
// ---------------------------------------------------------------------------

type AudioSegment = DialogueTranslation & { audioUrl?: string; audioDataUrl?: string; storageKey?: string | null };

function base64ToBytes(base64: string): Uint8Array {
  const bin = atob(base64.replace(/\s/g, ""));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(bin);
}

async function segmentAudioBytes(segment: AudioSegment): Promise<Uint8Array> {
  if (segment.audioDataUrl) return base64ToBytes(segment.audioDataUrl.replace(/^data:[^;]+;base64,/, ""));
  if (segment.audioUrl) {
    const response = await fetch(segment.audioUrl);
    if (!response.ok) throw new Error(`TTS audio download failed (${response.status})`);
    return new Uint8Array(await response.arrayBuffer());
  }
  throw new Error("NO_TTS_AUDIO_AVAILABLE");
}

/** Remove ID3v2 header / ID3v1 trailer so concatenated MP3 frames stay clean. */
function stripMp3Tags(bytes: Uint8Array): Uint8Array {
  let start = 0;
  let end = bytes.length;
  if (bytes.length > 10 && bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
    const size = ((bytes[6] & 0x7f) << 21) | ((bytes[7] & 0x7f) << 14) | ((bytes[8] & 0x7f) << 7) | (bytes[9] & 0x7f);
    start = Math.min(bytes.length, 10 + size + ((bytes[5] & 0x10) ? 10 : 0));
  }
  if (end - start > 128 && bytes[end - 128] === 0x54 && bytes[end - 127] === 0x41 && bytes[end - 126] === 0x47) end -= 128;
  // Drop a leading Xing/Info header frame: its stored frame count would
  // make players report the first segment's duration for the whole file.
  const first = parseMp3Frame(bytes, start);
  if (first && start + first.frameLength <= end) {
    const frameText = String.fromCharCode(...bytes.subarray(start, start + first.frameLength));
    if (frameText.includes("Xing") || frameText.includes("Info")) start += first.frameLength;
  }
  return bytes.subarray(start, end);
}

type Mp3FrameInfo = { offset: number; frameLength: number; duration: number; header: Uint8Array };

const MP3_BITRATES_V1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const MP3_BITRATES_V2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
const MP3_SAMPLE_RATES: Record<number, number[]> = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };

/** Parse one MPEG Layer III frame header at `offset`; null when not a frame. */
function parseMp3Frame(bytes: Uint8Array, offset: number): Mp3FrameInfo | null {
  if (offset + 4 > bytes.length) return null;
  const b0 = bytes[offset]; const b1 = bytes[offset + 1]; const b2 = bytes[offset + 2];
  if (b0 !== 0xff || (b1 & 0xe0) !== 0xe0) return null;
  const version = (b1 >> 3) & 0x03; // 3=MPEG1, 2=MPEG2, 0=MPEG2.5, 1=reserved
  const layer = (b1 >> 1) & 0x03; // 1=Layer III
  if (version === 1 || layer !== 1) return null;
  const bitrateIndex = (b2 >> 4) & 0x0f;
  const sampleRateIndex = (b2 >> 2) & 0x03;
  const padding = (b2 >> 1) & 0x01;
  if (bitrateIndex === 0 || bitrateIndex === 15 || sampleRateIndex === 3) return null;
  const bitrateKbps = (version === 3 ? MP3_BITRATES_V1 : MP3_BITRATES_V2)[bitrateIndex];
  const sampleRate = MP3_SAMPLE_RATES[version][sampleRateIndex];
  const coefficient = version === 3 ? 144 : 72;
  const frameLength = Math.floor((coefficient * bitrateKbps * 1000) / sampleRate) + padding;
  const samplesPerFrame = version === 3 ? 1152 : 576;
  if (frameLength < 4) return null;
  return { offset, frameLength, duration: samplesPerFrame / sampleRate, header: bytes.slice(offset, offset + 4) };
}

/**
 * Walk the MP3 frames to measure the real duration (Edge TTS is usually
 * 24 kHz / 48 kbps, so byte-size guesses would be far off). Returns the
 * duration plus the first frame header, which silent padding reuses so the
 * inserted silence matches sample rate / bitrate / channel mode exactly.
 */
function inspectMp3(bytes: Uint8Array): { duration: number; firstFrame: Mp3FrameInfo | null } {
  let offset = 0;
  let duration = 0;
  let firstFrame: Mp3FrameInfo | null = null;
  while (offset + 4 <= bytes.length) {
    const frame = parseMp3Frame(bytes, offset);
    if (!frame) { offset += 1; continue; } // resync past junk/Xing gaps
    if (!firstFrame) firstFrame = frame;
    duration += frame.duration;
    offset += frame.frameLength;
  }
  return { duration, firstFrame };
}

/**
 * Build `seconds` of silence as MP3 frames: the segment's own frame header
 * with a zeroed payload decodes as silence in ffmpeg/players. Best effort —
 * a frame is ~24-26 ms, so placement is quantised to one frame.
 */
function silentMp3Frames(template: Mp3FrameInfo | null, seconds: number): Uint8Array {
  if (seconds <= 0) return new Uint8Array(0);
  // Fallback template: MPEG2, 24 kHz, 48 kbps, mono-ish header (Edge TTS-like).
  const header = template?.header ?? new Uint8Array([0xff, 0xf3, 0x64, 0xc0]);
  const frameLength = template?.frameLength ?? 144;
  const frameDuration = template?.duration ?? 576 / 24000;
  const count = Math.max(1, Math.round(seconds / frameDuration));
  const out = new Uint8Array(count * frameLength);
  for (let i = 0; i < count; i += 1) out.set(header, i * frameLength);
  return out;
}

function concatBytes(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { merged.set(chunk, offset); offset += chunk.length; }
  return merged;
}

/**
 * Smart-sync combine (on-device, no server): segments are laid out on a
 * timeline so each Myanmar line starts at its original `start` time.
 * Silence MP3 frames fill the gaps (including a leading gap before the
 * first line). Segment durations are measured by parsing MP3 frames, with
 * `end - start` as fallback. Best-effort limits: placement is quantised to
 * one MP3 frame (~26 ms), and lines that overlap in the source cannot
 * overlap in one concatenated MP3 — a late line simply starts right after
 * the previous one ends, shifting later lines by the overrun.
 */
export async function combineVoiceoverMp3(segments: AudioSegment[], duration?: number) {
  const ready = segments
    .filter((segment) => segment.audioDataUrl || segment.audioUrl)
    .sort((a, b) => (a.start ?? 0) - (b.start ?? 0));
  if (!ready.length) throw new Error("NO_TTS_AUDIO_AVAILABLE");

  const chunks: Uint8Array[] = [];
  let cursor = 0; // seconds already written to the combined track
  let lastTemplate: Mp3FrameInfo | null = null;
  for (const segment of ready) {
    const bytes = stripMp3Tags(await segmentAudioBytes(segment));
    const { duration: measured, firstFrame } = inspectMp3(bytes);
    const segmentDuration = measured > 0 ? measured : Math.max(0.1, (segment.end ?? (segment.start ?? 0) + 1) - (segment.start ?? 0));
    const targetStart = Math.max(0, segment.start ?? cursor);
    const gap = targetStart - cursor;
    if (gap > 0.03) {
      const silence = silentMp3Frames(firstFrame ?? lastTemplate, gap);
      chunks.push(silence);
      const frameDuration = (firstFrame ?? lastTemplate)?.duration ?? 576 / 24000;
      cursor += Math.round(gap / frameDuration) * frameDuration;
    }
    chunks.push(bytes);
    cursor += segmentDuration;
    if (firstFrame) lastTemplate = firstFrame;
  }

  const merged = concatBytes(chunks);
  return {
    audioDataUrl: `data:audio/mpeg;base64,${bytesToBase64(merged)}`,
    duration: Math.max(duration ?? 0, cursor, 1),
    subtitleCount: ready.length,
  };
}

function assTime(seconds: number) {
  const safe = Math.max(0, seconds);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const sec = Math.floor(safe % 60);
  const cs = Math.floor((safe - Math.floor(safe)) * 100);
  return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
}

function buildAssSubtitles(segments: AudioSegment[], options: SubtitleRenderOptions, videoWidth: number, videoHeight: number): string {
  const previewHeight = Math.max(120, Number(options.previewHeight) || 220);
  const fontSize = Math.max(12, Math.min(180, Math.round((options.fontSize * videoHeight) / previewHeight)));
  const x = Math.round(videoWidth / 2);
  const y = Math.round((videoHeight * Math.max(8, Math.min(92, options.positionY))) / 100);
  const header = `[Script Info]\nScriptType: v4.00+\nPlayResX: ${videoWidth}\nPlayResY: ${videoHeight}\nWrapStyle: 0\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\nStyle: Default,${options.fontFamily},${fontSize},&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,0,0,1,2,1,5,40,40,20,1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n`;
  const events = segments
    .filter((segment) => segment.myanmar?.trim())
    .map((segment) => {
      const startAt = Math.max(0, segment.start ?? 0);
      const endAt = Math.max(startAt + 0.4, segment.end ?? startAt + 1);
      const text = segment.myanmar.trim().replace(/\\/g, "\\\\").replace(/\{/g, "\\{").replace(/\}/g, "\\}").replace(/\r?\n/g, "\\N");
      return `Dialogue: 0,${assTime(startAt)},${assTime(endAt)},Default,,0,0,0,,{\\pos(${x},${y})}${text}`;
    })
    .join("\n");
  return header + events + "\n";
}

/** Escape a filesystem path for use inside an ffmpeg filter argument. */
function escapeFilterPath(path: string): string {
  return path.replace(/\\/g, "\\\\").replace(/:/g, "\\:").replace(/'/g, "\\'").replace(/\[/g, "\\[").replace(/\]/g, "\\]").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

function uriToPath(uri: string): string {
  return decodeURIComponent(uri.replace(/^file:\/\//, ""));
}

/**
 * On-device final render with FFmpegKit (full-gpl package: libass for ASS
 * burn-in + libx264). No upload, so no LIMIT_FIELD_VALUE / server errors.
 * Input 0 = source movie (copied to cache), input 1 = combined Myanmar MP3
 * (the id:-1 audio segment, or combined here from per-line audio).
 */
async function renderDubbedVideoOnDevice(
  asset: { uri: string; fileName?: string | null; mimeType?: string | null; width?: number | null; height?: number | null; duration?: number | null },
  segments: AudioSegment[],
  options: SubtitleRenderOptions,
) {
  // Lazy require: the native module does not exist on web / in Expo Go.
  let FFmpegKit: any; let FFprobeKit: any; let ReturnCode: any;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    ({ FFmpegKit, FFprobeKit, ReturnCode } = require("ffmpeg-kit-react-native"));
  } catch {
    throw new Error("FFmpegKit native module မရပါ။ APK အသစ်ကို install လုပ်ပြီး ပြန်စမ်းပါ။");
  }
  const cache = FileSystem.cacheDirectory;
  if (!cache) throw new Error("Device cache path မရပါ။");
  const stamp = Date.now();
  const sourceUri = `${cache}mediahubmm-source-${stamp}.mp4`;
  const audioUri = `${cache}mediahubmm-voice-${stamp}.mp3`;
  const assUri = `${cache}mediahubmm-subtitles-${stamp}.ass`;
  const outputUri = `${cache}mediahubmm-myanmar-dub-${stamp}.mp4`;

  const combinedSegment = segments.find((segment) => segment.id === -1 && (segment.audioDataUrl || segment.audioUrl))
    ?? segments.find((segment) => (segment.audioDataUrl || segment.audioUrl) && !segment.myanmar?.trim());
  const subtitleSegments = segments.filter((segment) => segment.id !== -1);
  let audioBytes: Uint8Array;
  let voiceDuration = combinedSegment?.end ?? 0;
  if (combinedSegment) {
    audioBytes = await segmentAudioBytes(combinedSegment);
  } else {
    const withAudio = subtitleSegments.filter((segment) => segment.audioDataUrl || segment.audioUrl);
    if (!withAudio.length) throw new Error("Myanmar voice မရှိသေးပါ။ အရင် voice generate လုပ်ပါ။");
    const combined = await combineVoiceoverMp3(withAudio, asset.duration ? asset.duration / 1000 : undefined);
    audioBytes = base64ToBytes(combined.audioDataUrl.replace(/^data:[^;]+;base64,/, ""));
    voiceDuration = combined.duration;
  }

  await FileSystem.copyAsync({ from: asset.uri, to: sourceUri });
  await FileSystem.writeAsStringAsync(audioUri, bytesToBase64(audioBytes), { encoding: FileSystem.EncodingType.Base64 });

  // Probe for real dimensions / duration / original-audio presence.
  let videoWidth = asset.width ?? 1280;
  let videoHeight = asset.height ?? 720;
  let duration = asset.duration ? asset.duration / 1000 : voiceDuration;
  let hasOriginalAudio = false;
  try {
    const probeSession = await FFprobeKit.getMediaInformation(uriToPath(sourceUri));
    const info = probeSession.getMediaInformation?.();
    if (info) {
      const probedDuration = Number(info.getDuration?.());
      if (Number.isFinite(probedDuration) && probedDuration > 0) duration = probedDuration;
      for (const stream of info.getStreams?.() ?? []) {
        const type = stream.getType?.();
        if (type === "video") {
          videoWidth = Number(stream.getWidth?.()) || videoWidth;
          videoHeight = Number(stream.getHeight?.()) || videoHeight;
        }
        if (type === "audio") hasOriginalAudio = true;
      }
    }
  } catch { /* fall back to picker metadata */ }
  if (!duration || !Number.isFinite(duration)) duration = Math.max(voiceDuration, ...subtitleSegments.map((segment) => segment.end ?? 0), 1);

  await FileSystem.writeAsStringAsync(assUri, buildAssSubtitles(subtitleSegments, options, videoWidth, videoHeight), { encoding: FileSystem.EncodingType.UTF8 });

  // Video filter chain: optional hflip -> optional blur band -> ASS burn-in.
  const blurHeightPct = Math.max(6, Math.min(70, Number(options.blurHeight) || 28));
  const blurTopPct = Math.max(0, Math.min(100 - blurHeightPct, Number(options.blurTop) || 72));
  const blurHeightPx = Math.max(8, Math.round((videoHeight * blurHeightPct) / 100));
  const blurRadius = Math.max(1, Math.min(40, Math.round(Number(options.blurStrength) || 14), Math.floor(blurHeightPx / 2) - 1));
  const filters: string[] = [];
  filters.push(`[0:v]${options.flipHorizontal ? "hflip," : ""}setsar=1[base]`);
  let videoLabel = "[base]";
  if (options.blurOriginalSubtitles) {
    filters.push("[base]split=2[clean][blurSrc]");
    filters.push(`[blurSrc]crop=iw:${blurHeightPx}:0:ih*${(blurTopPct / 100).toFixed(4)},boxblur=luma_radius=${blurRadius}:luma_power=2:chroma_radius=${Math.max(1, Math.floor(blurRadius / 2))}:chroma_power=1[blurred]`);
    filters.push(`[clean][blurred]overlay=0:H*${(blurTopPct / 100).toFixed(4)}[blurredVideo]`);
    videoLabel = "[blurredVideo]";
  }
  // fontsdir points libass at Android system fonts (Noto Sans Myanmar).
  filters.push(`${videoLabel}subtitles='${escapeFilterPath(uriToPath(assUri))}':fontsdir=/system/fonts[vout]`);

  // Audio: Myanmar voice, optionally mixed over ducked original audio.
  if (options.preserveOriginalAudio && hasOriginalAudio) {
    filters.push("[0:a]aresample=48000,volume=0.35[original]");
    filters.push("[1:a]aresample=48000,apad[voice]");
    filters.push(`[original][voice]amix=inputs=2:duration=longest:dropout_transition=0,atrim=0:${duration.toFixed(3)}[aout]`);
  } else {
    filters.push(`[1:a]aresample=48000,apad,atrim=0:${duration.toFixed(3)}[aout]`);
  }

  const command = [
    "-y",
    `-i "${uriToPath(sourceUri)}"`,
    `-i "${uriToPath(audioUri)}"`,
    `-filter_complex "${filters.join(";")}"`,
    `-map "[vout]" -map "[aout]"`,
    "-c:v libx264 -preset ultrafast -crf 26 -pix_fmt yuv420p",
    "-c:a aac -b:a 128k -ar 48000 -ac 2",
    `-t ${duration.toFixed(3)} -movflags +faststart`,
    `"${uriToPath(outputUri)}"`,
  ].join(" ");

  const session = await FFmpegKit.execute(command);
  const returnCode = await session.getReturnCode();
  if (!ReturnCode.isSuccess(returnCode)) {
    const logs = (await session.getLogsAsString?.().catch(() => "")) || "";
    const tail = logs.trim().split("\n").slice(-4).join(" ");
    throw new Error(`ဖုန်းထဲ render မအောင်မြင်ပါ။ ${tail}`.trim());
  }
  const outputInfo = await FileSystem.getInfoAsync(outputUri);
  if (!outputInfo.exists || !("size" in outputInfo) || !outputInfo.size) throw new Error("Render ပြီးသော်လည်း MP4 file မထွက်ပါ။");
  // Keep the output (caller plays/downloads it); drop the temp inputs.
  await Promise.all([sourceUri, audioUri, assUri].map((uri) => FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => undefined)));
  return { videoUrl: outputUri, duration, subtitleCount: subtitleSegments.filter((segment) => segment.myanmar?.trim()).length };
}

export async function renderDubbedVideo(asset: { uri: string; fileName?: string | null; mimeType?: string | null; width?: number | null; height?: number | null; duration?: number | null }, segments: AudioSegment[], subtitleOptions: SubtitleRenderOptions) {
  // Native: render entirely on the phone. Uploading the movie + base64 TTS
  // to the server failed with LIMIT_FIELD_VALUE, so only web uses it now.
  if (Platform.OS !== "web") return renderDubbedVideoOnDevice(asset, segments, subtitleOptions);
  const apiBase = getApiBaseUrl();
  const mimeType = asset.mimeType?.startsWith("video/") ? asset.mimeType : "video/mp4";
  const uriName = asset.uri.split(/[?#]/)[0].split("/").pop() || "";
  const rawName = asset.fileName || uriName || "movie.mp4";
  const fileName = /\.[a-z0-9]{2,5}$/i.test(rawName) ? rawName : `${rawName}.mp4`;
  const form = new FormData();
  const blob = await fetch(asset.uri).then((response) => response.blob());
  form.append("file", blob, fileName);
  form.append("segments", JSON.stringify(segments));
  form.append("subtitleOptions", JSON.stringify(subtitleOptions));
  const response = await fetch(`${apiBase}/api/media/render-dubbed`, { method: "POST", headers: apiHeaders(), body: form, credentials: "include" });
  const raw = await response.text();
  const payload = (() => { try { return JSON.parse(raw) as { videoUrl?: string; duration?: number; subtitleCount?: number; error?: string }; } catch { return {}; } })();
  if (!response.ok) throw new Error(payload.error ?? `Final video rendering failed (${response.status})`);
  if (!payload.videoUrl) throw new Error("Final video URL မရပါ။");
  return payload;
}
