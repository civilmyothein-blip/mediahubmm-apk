import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { storageGetSignedUrl, storagePut } from "./storage";
import { ENV } from "./_core/env";

const execFileAsync = promisify(execFile);

export type TranscriptSegment = { id?: number; start?: number; end?: number; text: string };
export type DialogueTranslation = { id: number; start?: number; end?: number; original: string; myanmar: string };
export type SpeechProvider = "edge" | "offline" | "gemini";

function cleanTranscript(text: string) {
  return text.replace(/\[[^\]]+\]|\([^)]*\)/g, "").replace(/\s{2,}/g, " ").trim();
}

export async function transcribeMedia(buffer: Buffer, filename: string, mimeType: string) {
  if (!ENV.forgeApiUrl || !ENV.forgeApiKey) throw new Error("TRANSCRIPTION_NOT_CONFIGURED");
  const endpoint = `${ENV.forgeApiUrl.replace(/\/+$/, "")}/v1/audio/transcriptions`;
  const request = async (audio: Buffer, uploadName: string, uploadMime: string) => {
    const body = new FormData();
    body.append("file", new Blob([new Uint8Array(audio)], { type: uploadMime }), uploadName);
    body.append("model", "scribe_v2");
    // Leave the source language unset: movie dialogue is commonly English or mixed-language.
    body.append("response_format", "verbose_json");
    const response = await fetch(endpoint, { method: "POST", headers: { Authorization: `Bearer ${ENV.forgeApiKey}` }, body });
    const payload = (await response.json().catch(() => ({}))) as { text?: string; language?: string; duration?: number; segments?: TranscriptSegment[]; words?: unknown[]; error?: { message?: string } | string };
    if (!response.ok) throw new Error(typeof payload.error === "string" ? payload.error : payload.error?.message ?? `TRANSCRIPTION_FAILED_${response.status}`);
    return payload;
  };

  try {
    const payload = await request(buffer, filename, mimeType || "video/mp4");
    return { text: cleanTranscript(payload.text ?? ""), language: payload.language ?? "my", duration: payload.duration ?? null, segments: (payload.segments ?? []).map((segment) => ({ ...segment, text: cleanTranscript(segment.text) })), words: payload.words ?? [] };
  } catch (firstError) {
    if (!mimeType.startsWith("video/")) throw firstError;
    const workDir = await fs.mkdtemp(path.join(os.tmpdir(), "mediahubmm-transcribe-"));
    try {
      const sourcePath = path.join(workDir, "source.video");
      const audioPath = path.join(workDir, "dialogue.wav");
      await fs.writeFile(sourcePath, buffer);
      await execFileAsync("ffmpeg", ["-y", "-i", sourcePath, "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", audioPath], { timeout: 180_000, maxBuffer: 2 * 1024 * 1024 });
      const payload = await request(await fs.readFile(audioPath), "dialogue.wav", "audio/wav");
      return { text: cleanTranscript(payload.text ?? ""), language: payload.language ?? "my", duration: payload.duration ?? null, segments: (payload.segments ?? []).map((segment) => ({ ...segment, text: cleanTranscript(segment.text) })), words: payload.words ?? [] };
    } catch (fallbackError) {
      const first = firstError instanceof Error ? firstError.message : "initial video transcription failed";
      const fallback = fallbackError instanceof Error ? fallbackError.message : "audio fallback failed";
      throw new Error(`TRANSCRIPTION_FAILED: video and audio fallback failed. ${first}; ${fallback}`);
    } finally {
      await fs.rm(workDir, { recursive: true, force: true }).catch(() => undefined);
    }
  }
}

export async function translateDialogueSegments(segments: Array<{ id: number; start?: number; end?: number; text: string }>): Promise<DialogueTranslation[]> {
  if (!ENV.forgeApiUrl || !ENV.forgeApiKey) throw new Error("TRANSLATION_NOT_CONFIGURED");
  const response = await fetch(`${ENV.forgeApiUrl.replace(/\/+$/, "")}/v1/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${ENV.forgeApiKey}` },
    body: JSON.stringify({
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "You are a professional movie dialogue translator. Translate each line into natural spoken Myanmar Burmese. Preserve meaning, emotion, names, and line order. Return JSON only in the shape {\"translations\":[{\"id\":number,\"myanmar\":string}]} with no markdown." },
        { role: "user", content: JSON.stringify({ segments: segments.map(({ id, text }) => ({ id, text })) }) },
      ],
    }),
  });
  const body = (await response.json().catch(() => ({}))) as { choices?: Array<{ message?: { content?: string } }>; error?: { message?: string } };
  if (!response.ok) throw new Error(body.error?.message ?? `TRANSLATION_FAILED_${response.status}`);
  const raw = body.choices?.[0]?.message?.content?.trim() ?? "";
  let parsed: { translations?: Array<{ id: number; myanmar: string }> };
  try { parsed = JSON.parse(raw.replace(/^```json\s*|\s*```$/g, "")) as { translations?: Array<{ id: number; myanmar: string }> }; } catch { throw new Error("TRANSLATION_INVALID_JSON"); }
  const byId = new Map((parsed.translations ?? []).map((item) => [item.id, item.myanmar]));
  return segments.map((segment) => ({ id: segment.id, start: segment.start, end: segment.end, original: segment.text, myanmar: byId.get(segment.id) ?? segment.text }));
}

function findAudioData(value: unknown): string | null {
  if (!value || typeof value !== "object") return null;
  if (Array.isArray(value)) { for (const item of value) { const found = findAudioData(item); if (found) return found; } return null; }
  const record = value as Record<string, unknown>;
  if (typeof record.data === "string" && record.data.length > 1000) return record.data;
  for (const nested of Object.values(record)) { const found = findAudioData(nested); if (found) return found; }
  return null;
}

async function storeMp3File(filePath: string, provider: SpeechProvider) {
  const mp3Path = path.join(path.dirname(filePath), `${path.basename(filePath, path.extname(filePath))}.mp3`);
  await execFileAsync("ffmpeg", ["-y", "-i", filePath, "-vn", "-codec:a", "libmp3lame", "-q:a", "3", mp3Path], { timeout: 120_000, maxBuffer: 2 * 1024 * 1024 });
  const audio = await fs.readFile(mp3Path);
  try {
    const stored = await storagePut(`private/voiceovers/${provider}/${crypto.randomUUID()}.mp3`, audio, "audio/mpeg");
    return { audioUrl: await storageGetSignedUrl(stored.key), mimeType: "audio/mpeg", storageKey: stored.key, provider };
  } catch {
    return { audioDataUrl: `data:audio/mpeg;base64,${audio.toString("base64")}`, mimeType: "audio/mpeg", storageKey: null, provider };
  }
}

async function synthesizeWithEdge(text: string, voice: string, workDir: string) {
  const mp3 = path.join(workDir, "edge.mp3");
  const wav = path.join(workDir, "edge.wav");
  const edgeBin = process.env.EDGE_TTS_BIN || (process.env.NODE_ENV === "production" ? "/opt/edge-tts/bin/edge-tts" : path.join(process.cwd(), ".venv", "bin", "edge-tts"));
  const cleanText = text.replace(/\0/g, " ").replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F]/g, " ").trim();
  let lastError: unknown;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      await execFileAsync(edgeBin, ["--voice", voice, "--text", cleanText, "--write-media", mp3], { timeout: 120_000, maxBuffer: 2 * 1024 * 1024 });
      lastError = undefined;
      break;
    } catch (error) {
      lastError = error;
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 700));
    }
  }
  if (lastError) throw lastError;
  await execFileAsync("ffmpeg", ["-y", "-i", mp3, "-ar", "24000", "-ac", "1", "-c:a", "pcm_s16le", wav], { timeout: 120_000, maxBuffer: 2 * 1024 * 1024 });
  return wav;
}

async function synthesizeOffline(text: string, requestedVoice: string, workDir: string) {
  const voices = await execFileAsync(process.env.OFFLINE_TTS_BIN || "espeak-ng", ["--voices"], { timeout: 15_000, maxBuffer: 2 * 1024 * 1024 }).then((result) => result.stdout).catch(() => "");
  const locale = process.env.OFFLINE_TTS_LOCALE || "my";
  if (!voices.split("\n").some((line) => new RegExp(`\\b${locale.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(line))) {
    throw new Error("OFFLINE_MYANMAR_VOICE_NOT_AVAILABLE: ဒီ server/device မှာ မြန်မာ offline voice model မရှိသေးပါ။ Edge TTS ကိုရွေးပါ။");
  }
  const wav = path.join(workDir, "offline.wav");
  await execFileAsync(process.env.OFFLINE_TTS_BIN || "espeak-ng", ["-v", requestedVoice || locale, "-s", "145", "-w", wav, text], { timeout: 120_000, maxBuffer: 2 * 1024 * 1024 });
  return wav;
}

async function synthesizeWithGemini(text: string, style: string, voice: string) {
  if (!ENV.geminiApiKey) throw new Error("GEMINI_API_KEY_NOT_CONFIGURED");
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": ENV.geminiApiKey }, body: JSON.stringify({ model: ENV.geminiTtsModel, input: [{ type: "user_input", content: [{ type: "text", text, annotations: [{ type: "speech_metadata", style }] }] }], response_format: { type: "audio" }, generation_config: { speech_config: [{ voice }] } }) });
  const payload = (await response.json().catch(() => ({}))) as { error?: { message?: string } | string; steps?: unknown[]; output_audio?: { data?: string } };
  if (!response.ok) throw new Error(typeof payload.error === "string" ? payload.error : payload.error?.message ?? `TTS_FAILED_${response.status}`);
  const audioBase64 = payload.output_audio?.data ?? findAudioData(payload.steps);
  if (!audioBase64) throw new Error("TTS_RETURNED_NO_AUDIO");
  return { audioBase64, provider: "gemini" as const };
}

export async function synthesizeMyanmarSpeech(text: string, style: string, voice: string, provider: SpeechProvider = "edge") {
  if (provider === "gemini") {
    const result = await synthesizeWithGemini(text, style, voice);
    try {
      const workDir = await fs.mkdtemp(path.join(os.tmpdir(), "mediahubmm-gemini-"));
      try {
        const inputPath = path.join(workDir, "gemini-audio.bin");
        await fs.writeFile(inputPath, Buffer.from(result.audioBase64, "base64"));
        return await storeMp3File(inputPath, result.provider);
      } finally {
        await fs.rm(workDir, { recursive: true, force: true }).catch(() => undefined);
      }
    } catch {
      return { audioDataUrl: `data:audio/mpeg;base64,${result.audioBase64}`, mimeType: "audio/mpeg", storageKey: null, provider: result.provider };
    }
  }

  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), "mediahubmm-tts-"));
  try {
    const wav = provider === "offline" ? await synthesizeOffline(text, voice, workDir) : await synthesizeWithEdge(text, voice || "my-MM-NilarNeural", workDir);
    return await storeMp3File(wav, provider);
  } catch (error) {
    if (provider === "edge") throw new Error(`EDGE_TTS_FAILED: ${error instanceof Error ? error.message : "အင်တာနက်မရနိုင်ပါ။"}`);
    throw error;
  } finally {
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => undefined);
  }
}
