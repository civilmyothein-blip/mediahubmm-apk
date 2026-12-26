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

export async function combineVoiceoverMp3(segments: Array<DialogueTranslation & { audioUrl?: string; audioDataUrl?: string; storageKey?: string | null }>, duration?: number) {
  // On-device combine (no server): concatenate MP3 frames in segment order.
  const ready = segments.filter((x) => x.audioDataUrl || x.audioUrl);
  if (!ready.length) throw new Error("NO_TTS_AUDIO_AVAILABLE");
  const parts: string[] = [];
  for (const seg of ready) {
    if (seg.audioDataUrl) parts.push(seg.audioDataUrl.replace(/^data:[^;]+;base64,/, ""));
    else if (seg.audioUrl) {
      const buf = await fetch(seg.audioUrl).then((r) => r.arrayBuffer());
      let bin = ""; const bytes = new Uint8Array(buf);
      for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
      parts.push(btoa(bin));
    }
  }
  // Decode each base64 part to bytes, concat, re-encode
  const chunks = parts.map((b64) => { const bin = atob(b64); const arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i); return arr; });
  const total = chunks.reduce((a, c) => a + c.length, 0);
  const merged = new Uint8Array(total); let off = 0;
  for (const c of chunks) { merged.set(c, off); off += c.length; }
  let bin = ""; for (let i = 0; i < merged.length; i += 8192) bin += String.fromCharCode(...merged.subarray(i, i + 8192));
  return { audioDataUrl: `data:audio/mpeg;base64,${btoa(bin)}`, duration: duration ?? Math.max(...ready.map((x) => x.end ?? 0), 1), subtitleCount: ready.length };
}

export async function renderDubbedVideo(asset: { uri: string; fileName?: string | null; mimeType?: string | null }, segments: Array<DialogueTranslation & { audioUrl?: string; audioDataUrl?: string; storageKey?: string | null }>, subtitleOptions: SubtitleRenderOptions) {
  const apiBase = getApiBaseUrl();
  const mimeType = asset.mimeType?.startsWith("video/") ? asset.mimeType : "video/mp4";
  const uriName = asset.uri.split(/[?#]/)[0].split("/").pop() || "";
  const rawName = asset.fileName || uriName || "movie.mp4";
  const fileName = /\.[a-z0-9]{2,5}$/i.test(rawName) ? rawName : `${rawName}.mp4`;
  let raw: string;
  let status: number;
  if (Platform.OS === "web") {
    const form = new FormData();
    const blob = await fetch(asset.uri).then((response) => response.blob());
    form.append("file", blob, fileName);
    form.append("segments", JSON.stringify(segments));
    form.append("subtitleOptions", JSON.stringify(subtitleOptions));
    const response = await fetch(`${apiBase}/api/media/render-dubbed`, { method: "POST", headers: apiHeaders(), body: form, credentials: "include" });
    raw = await response.text();
    status = response.status;
  } else {
    let uploadUri = asset.uri;
    let copiedUri: string | null = null;
    try {
      if (FileSystem.cacheDirectory) {
        copiedUri = `${FileSystem.cacheDirectory}mediahubmm-render-${Date.now()}-${fileName}`;
        await FileSystem.copyAsync({ from: asset.uri, to: copiedUri });
        uploadUri = copiedUri;
      }
      const result = await FileSystem.uploadAsync(`${apiBase}/api/media/render-dubbed`, uploadUri, {
        uploadType: FileSystem.FileSystemUploadType.MULTIPART,
        fieldName: "file",
        mimeType,
        parameters: { segments: JSON.stringify(segments), subtitleOptions: JSON.stringify(subtitleOptions) },
        headers: apiHeaders(),
      });
      raw = result.body;
      status = result.status;
    } finally {
      if (copiedUri) await FileSystem.deleteAsync(copiedUri, { idempotent: true }).catch(() => undefined);
    }
  }
  const payload = (() => { try { return JSON.parse(raw) as { videoUrl?: string; duration?: number; subtitleCount?: number; error?: string }; } catch { return {}; } })();
  if (status < 200 || status >= 300) throw new Error(payload.error ?? `Final video rendering failed (${status})`);
  if (!payload.videoUrl) throw new Error("Final video URL မရပါ။");
  return payload;
}
