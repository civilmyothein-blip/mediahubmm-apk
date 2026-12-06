import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { promisify } from "node:util";
import { storageGetSignedUrl, storagePut } from "./storage";

const execFileAsync = promisify(execFile);
const CHUNK_SECONDS = 45;
type RenderSegment = { id: number; start?: number; end?: number; myanmar: string; audioUrl?: string; audioDataUrl?: string; storageKey?: string | null };
type PreparedTrack = { path: string; start: number; end: number };
export type SubtitleRenderOptions = { fontFamily: "Noto Sans Myanmar" | "DejaVu Sans" | "Liberation Sans"; fontSize: number; positionY: number; blurOriginalSubtitles: boolean; blurTop: number; blurHeight: number; blurStrength: number; preserveOriginalAudio: boolean; flipHorizontal: boolean; previewHeight: number };
type Probe = { streams?: Array<{ codec_type?: string; width?: number; height?: number }>; format?: { duration?: string } };

function dataUrlToBuffer(value: string) { const match = value.match(/^data:[^;]+;base64,(.+)$/s); if (!match) throw new Error("INVALID_AUDIO_DATA_URL"); return Buffer.from(match[1], "base64"); }
async function fetchAudio(segment: RenderSegment) { if (segment.audioDataUrl) return dataUrlToBuffer(segment.audioDataUrl); let url = segment.audioUrl; if (!url && segment.storageKey) url = await storageGetSignedUrl(segment.storageKey); if (!url) throw new Error(`MISSING_AUDIO_FOR_SEGMENT_${segment.id}`); const response = await fetch(url); if (!response.ok) throw new Error(`AUDIO_DOWNLOAD_FAILED_${segment.id}_${response.status}`); return Buffer.from(await response.arrayBuffer()); }

export async function combineVoiceoverMp3(segments: RenderSegment[], requestedDuration?: number) {
  const working = await mkdtemp(join(tmpdir(), "mediahubmm-tts-mix-"));
  try {
    const duration = Math.max(requestedDuration ?? 0, ...segments.map((item) => (item.end ?? (item.start ?? 0) + 1)), 1);
    const inputs: string[] = [];
    const filters: string[] = [];
    const successful: RenderSegment[] = [];
    for (const segment of segments) {
      try {
        const inputPath = join(working, `input-${segment.id}.audio`);
        const trackPath = join(working, `track-${segment.id}.wav`);
        await writeFile(inputPath, await fetchAudio(segment));
        const delay = Math.max(0, Math.round((segment.start ?? 0) * 1000));
        await execFileAsync("ffmpeg", ["-y", "-i", inputPath, "-af", `aresample=48000,adelay=${delay}|${delay}`, "-ac", "2", "-ar", "48000", trackPath], { maxBuffer: 2 * 1024 * 1024 });
        inputs.push(trackPath); successful.push(segment);
      } catch (error) { console.warn(`[render] skipping unavailable voice segment ${segment.id}:`, error instanceof Error ? error.message : error); }
    }
    if (!inputs.length) throw new Error("NO_TTS_AUDIO_AVAILABLE");
    const outputPath = join(working, "mediahubmm-all-tts.mp3");
    const args: string[] = ["-y"];
    inputs.forEach((input) => args.push("-i", input));
    const labels = inputs.map((_input, index) => `[${index}:a]`).join("");
    args.push("-filter_complex", `${labels}amix=inputs=${inputs.length}:duration=longest:dropout_transition=0,aresample=48000,apad,atrim=duration=${duration}[mixed]`, "-map", "[mixed]", "-codec:a", "libmp3lame", "-q:a", "3", outputPath);
    await execFileAsync("ffmpeg", args, { maxBuffer: 10 * 1024 * 1024 });
    const audio = await readFile(outputPath);
    try {
      const stored = await storagePut(`private/voiceovers/combined/${crypto.randomUUID()}.mp3`, audio, "audio/mpeg");
      return { audioUrl: await storageGetSignedUrl(stored.key), audioMimeType: "audio/mpeg", storageKey: stored.key, duration, subtitleCount: successful.length };
    } catch {
      return { audioDataUrl: `data:audio/mpeg;base64,${audio.toString("base64")}`, audioMimeType: "audio/mpeg", storageKey: null, duration, subtitleCount: successful.length };
    }
  } finally { await rm(working, { recursive: true, force: true }).catch(() => undefined); }
}
function assTime(seconds: number) { const safe = Math.max(0, seconds); const h = Math.floor(safe / 3600); const m = Math.floor((safe % 3600) / 60); const s = Math.floor(safe % 60); const cs = Math.floor((safe - Math.floor(safe)) * 100); return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(cs).padStart(2, "0")}`; }

async function renderChunk(sourcePath: string, chunkPath: string, assPath: string, trackPaths: string[], chunkStart: number, chunkDuration: number, videoFilter: string, hasSourceAudio: boolean) {
  const args: string[] = ["-y", "-ss", String(chunkStart), "-t", String(chunkDuration), "-i", sourcePath];
  for (const track of trackPaths) args.push("-ss", String(chunkStart), "-t", String(chunkDuration), "-i", track);
  const audioLabels: string[] = [];
  const filters: string[] = [];
  if (hasSourceAudio) { filters.push("[0:a]volume=0.35[original]"); audioLabels.push("[original]"); }
  trackPaths.forEach((_track, index) => audioLabels.push(`[${index + 1}:a]`));
  if (audioLabels.length) filters.push(`${audioLabels.join("")}amix=inputs=${audioLabels.length}:duration=longest:dropout_transition=0,aresample=48000,apad,atrim=duration=${chunkDuration}[dubbed]`);
  else filters.push(`anullsrc=channel_layout=stereo:sample_rate=48000,atrim=duration=${chunkDuration}[dubbed]`);
  const subtitlePath = assPath.replace(/\\/g, "\\\\").replace(/:/g, "\\:").replace(/'/g, "\\'");
  args.push("-filter_complex", filters.join(";"), "-map", "0:v:0", "-map", "[dubbed]", "-vf", `${videoFilter}subtitles='${subtitlePath}'`, "-c:v", "libx264", "-preset", "ultrafast", "-crf", "26", "-threads", "0", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-t", String(chunkDuration), "-movflags", "+faststart", chunkPath);
  await execFileAsync("ffmpeg", args, { maxBuffer: 10 * 1024 * 1024 });
}

export async function renderDubbedVideo(source: Buffer, sourceName: string, segments: RenderSegment[], options: SubtitleRenderOptions) {
  const working = await mkdtemp(join(tmpdir(), "mediahubmm-dub-"));
  try {
    const sourcePath = join(working, `source${extname(sourceName) || ".mp4"}`);
    const outputPath = join(working, "mediahubmm-myanmar-dub.mp4");
    await writeFile(sourcePath, source);
    const probe = JSON.parse((await execFileAsync("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", sourcePath])).stdout) as Probe;
    const duration = Number(probe.format?.duration ?? Math.max(...segments.map((item) => item.end ?? 0), 1));
    const sourceVideo = probe.streams?.find((stream) => stream.codec_type === "video");
    const videoWidth = sourceVideo?.width ?? 1920;
    const videoHeight = sourceVideo?.height ?? 1080;
    const hasSourceAudio = options.preserveOriginalAudio && (probe.streams?.some((stream) => stream.codec_type === "audio") ?? false);
    const sorted = [...segments].sort((a, b) => (a.start ?? 0) - (b.start ?? 0));
    const previewHeight = Math.max(120, Number(options.previewHeight) || 220);
    const renderFontSize = Math.max(12, Math.min(180, Math.round(options.fontSize * videoHeight / previewHeight)));
    const y = Math.round(videoHeight * Math.max(8, Math.min(92, options.positionY)) / 100);
    const x = Math.round(videoWidth / 2);
    const assHeader = `[Script Info]\nScriptType: v4.00+\nPlayResX: ${videoWidth}\nPlayResY: ${videoHeight}\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\nStyle: Default,${options.fontFamily},${renderFontSize},&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,0,0,1,2,1,5,40,40,20,1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n`;

    const preparedTracks: PreparedTrack[] = [];
    for (let batchStart = 0; batchStart < sorted.length; batchStart += 4) {
      const batch = sorted.slice(batchStart, batchStart + 4);
      const results = await Promise.allSettled(batch.map(async (segment) => {
        const inputPath = join(working, `input-${segment.id}.audio`);
        const trackPath = join(working, `track-${segment.id}.wav`);
        await writeFile(inputPath, await fetchAudio(segment));
        const delay = Math.max(0, Math.round((segment.start ?? 0) * 1000));
        await execFileAsync("ffmpeg", ["-y", "-i", inputPath, "-af", `aresample=48000,adelay=${delay}|${delay}`, "-ac", "2", "-ar", "48000", trackPath], { maxBuffer: 2 * 1024 * 1024 });
        return { path: trackPath, start: segment.start ?? 0, end: segment.end ?? ((segment.start ?? 0) + 1) };
      }));
      results.forEach((result, index) => {
        if (result.status === "fulfilled") preparedTracks.push(result.value);
        else console.warn(`[render] skipping unavailable voice segment ${batch[index].id}:`, result.reason instanceof Error ? result.reason.message : result.reason);
      });
    }

    const blurHeight = Math.max(8, Math.min(55, Number(options.blurHeight) || 28));
    const blurTop = Math.max(0, Math.min(100 - blurHeight, Number(options.blurTop) || 72));
    const blurStrength = Math.max(1, Math.min(40, Number(options.blurStrength) || 14));
    const videoPrefix = options.flipHorizontal ? "hflip," : "";
    const subtitleVideoFilter = options.blurOriginalSubtitles ? `split=2[clean][blur];[blur]crop=iw:ih*${blurHeight / 100}:0:ih*${blurTop / 100},gblur=sigma=${blurStrength}[blurred];[clean][blurred]overlay=0:H*${blurTop / 100},` : "";
    const videoFilter = `${videoPrefix}${subtitleVideoFilter}`;
    const chunkPaths: string[] = [];
    const chunkCount = Math.max(1, Math.ceil(duration / CHUNK_SECONDS));
    for (let chunkIndex = 0; chunkIndex < chunkCount; chunkIndex += 1) {
      const chunkStart = chunkIndex * CHUNK_SECONDS;
      const chunkDuration = Math.min(CHUNK_SECONDS, duration - chunkStart);
      const chunkSegments = sorted.filter((segment) => (segment.end ?? (segment.start ?? 0) + 1) > chunkStart && (segment.start ?? 0) < chunkStart + chunkDuration);
      const assEvents = chunkSegments.map((segment) => {
        const localStart = Math.max(0, (segment.start ?? 0) - chunkStart);
        const localEnd = Math.min(chunkDuration, Math.max((segment.start ?? 0) + 0.4, segment.end ?? (segment.start ?? 0) + 1) - chunkStart);
        return `Dialogue: 0,${assTime(localStart)},${assTime(Math.max(localStart + 0.4, localEnd))},Default,,0,0,0,,{\\pos(${x},${y})}${segment.myanmar.trim().replace(/\\/g, "\\\\").replace(/\n/g, "\\N")}`;
      }).join("\n");
      const assPath = join(working, `chunk-${chunkIndex}.ass`);
      await writeFile(assPath, assHeader + assEvents + "\n", "utf8");
      const chunkPath = join(working, `chunk-${String(chunkIndex).padStart(4, "0")}.mp4`);
      const chunkTrackPaths = preparedTracks.filter((track) => track.end > chunkStart && track.start < chunkStart + chunkDuration).map((track) => track.path);
      await renderChunk(sourcePath, chunkPath, assPath, chunkTrackPaths, chunkStart, chunkDuration, videoFilter, hasSourceAudio);
      chunkPaths.push(chunkPath);
    }

    const concatList = join(working, "concat.txt");
    await writeFile(concatList, chunkPaths.map((path) => `file '${path.replace(/'/g, "'\\''")}'`).join("\n") + "\n", "utf8");
    await execFileAsync("ffmpeg", ["-y", "-f", "concat", "-safe", "0", "-i", concatList, "-c", "copy", "-movflags", "+faststart", outputPath], { maxBuffer: 10 * 1024 * 1024 });
    const rendered = await readFile(outputPath);
    const stored = await storagePut(`private/dubbed/${crypto.randomUUID()}.mp4`, rendered, "video/mp4");
    return { videoUrl: await storageGetSignedUrl(stored.key), mimeType: "video/mp4", storageKey: stored.key, duration, subtitleCount: sorted.length };
  } catch (error) {
    const message = error instanceof Error ? error.message : "VIDEO_RENDER_FAILED";
    throw new Error(message.includes("ENOENT") ? "FFMPEG_NOT_AVAILABLE" : message);
  } finally {
    await rm(working, { recursive: true, force: true }).catch(() => undefined);
  }
}
