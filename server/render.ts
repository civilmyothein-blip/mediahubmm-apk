import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { promisify } from "node:util";
import { storageGetSignedUrl, storagePut } from "./storage";

const execFileAsync = promisify(execFile);
type RenderSegment = { id: number; start?: number; end?: number; myanmar: string; audioUrl?: string; audioDataUrl?: string; storageKey?: string | null };
export type SubtitleRenderOptions = { fontFamily: "Noto Sans Myanmar" | "DejaVu Sans" | "Liberation Sans"; fontSize: number; positionY: number; blurOriginalSubtitles: boolean; blurTop: number; blurHeight: number; blurStrength: number; preserveOriginalAudio: boolean; flipHorizontal: boolean; previewHeight: number };
type Probe = { streams?: Array<{ codec_type?: string; width?: number; height?: number }>; format?: { duration?: string } };
function srtStamp(seconds: number) { const safe = Math.max(0, seconds); const hours = Math.floor(safe / 3600); const minutes = Math.floor((safe % 3600) / 60); const whole = Math.floor(safe % 60); const millis = Math.round((safe - Math.floor(safe)) * 1000); return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(whole).padStart(2, "0")},${String(millis).padStart(3, "0")}`; }
function dataUrlToBuffer(value: string) { const match = value.match(/^data:[^;]+;base64,(.+)$/s); if (!match) throw new Error("INVALID_AUDIO_DATA_URL"); return Buffer.from(match[1], "base64"); }
async function fetchAudio(segment: RenderSegment) { if (segment.audioDataUrl) return dataUrlToBuffer(segment.audioDataUrl); let url = segment.audioUrl; if (!url && segment.storageKey) url = await storageGetSignedUrl(segment.storageKey); if (!url) throw new Error(`MISSING_AUDIO_FOR_SEGMENT_${segment.id}`); const response = await fetch(url); if (!response.ok) throw new Error(`AUDIO_DOWNLOAD_FAILED_${segment.id}_${response.status}`); return Buffer.from(await response.arrayBuffer()); }
export async function renderDubbedVideo(source: Buffer, sourceName: string, segments: RenderSegment[], options: SubtitleRenderOptions) {
  const working = await mkdtemp(join(tmpdir(), "mediahubmm-dub-"));
  try {
    const sourcePath = join(working, `source${extname(sourceName) || ".mp4"}`); const assPath = join(working, "myanmar.ass"); const outputPath = join(working, "mediahubmm-myanmar-dub.mp4");
    await writeFile(sourcePath, source);
    const probe = JSON.parse((await execFileAsync("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", sourcePath])).stdout) as Probe;
    const duration = Number(probe.format?.duration ?? Math.max(...segments.map((item) => item.end ?? 0), 1)); const sourceVideo = probe.streams?.find((stream) => stream.codec_type === "video"); const videoWidth = sourceVideo?.width ?? 1920; const videoHeight = sourceVideo?.height ?? 1080; const hasSourceAudio = options.preserveOriginalAudio && (probe.streams?.some((stream) => stream.codec_type === "audio") ?? false); const sorted = [...segments].sort((a, b) => (a.start ?? 0) - (b.start ?? 0));
    const assTime = (seconds: number) => { const safe = Math.max(0, seconds); const h = Math.floor(safe / 3600); const m = Math.floor((safe % 3600) / 60); const s = Math.floor(safe % 60); const cs = Math.floor((safe - Math.floor(safe)) * 100); return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(cs).padStart(2, "0")}`; };
    const y = Math.round(videoHeight * Math.max(8, Math.min(92, options.positionY)) / 100); const previewHeight = Math.max(120, Number(options.previewHeight) || 220); const renderFontSize = Math.max(12, Math.min(180, Math.round(options.fontSize * videoHeight / previewHeight)));
    const assHeader = `[Script Info]\nScriptType: v4.00+\nPlayResX: ${videoWidth}\nPlayResY: ${videoHeight}\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\nStyle: Default,${options.fontFamily},${renderFontSize},&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,0,0,1,2,1,5,40,40,20,1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n`;
    const assEvents = sorted.map((segment) => `Dialogue: 0,${assTime(segment.start ?? 0)},${assTime(Math.max((segment.start ?? 0) + 0.4, segment.end ?? (segment.start ?? 0) + 1))},Default,,0,0,0,,{\\pos(960,${y})}${segment.myanmar.trim().replace(/\\/g, "\\\\").replace(/\n/g, "\\N")}`).join("\n"); await writeFile(assPath, assHeader + assEvents + "\n", "utf8");
    const trackPaths: string[] = [];
    // Keep each voice file short. Expanding every line to the full movie duration makes
    // long movies and many dialogue lines consume huge disk/RAM and hit the API timeout.
    // Four small audio jobs at a time is faster without spawning an ffmpeg process per line.
    for (let batchStart = 0; batchStart < sorted.length; batchStart += 4) {
      const batch = sorted.slice(batchStart, batchStart + 4);
      const results = await Promise.allSettled(batch.map(async (segment) => {
        const inputPath = join(working, `input-${segment.id}.audio`);
        const trackPath = join(working, `track-${segment.id}.wav`);
        await writeFile(inputPath, await fetchAudio(segment));
        const delay = Math.max(0, Math.round((segment.start ?? 0) * 1000));
        await execFileAsync("ffmpeg", ["-y", "-i", inputPath, "-af", `aresample=48000,adelay=${delay}|${delay}`, "-ac", "2", "-ar", "48000", trackPath], { maxBuffer: 2 * 1024 * 1024 });
        return trackPath;
      }));
      results.forEach((result, index) => {
        if (result.status === "fulfilled") trackPaths.push(result.value);
        else console.warn(`[render] skipping unavailable voice segment ${batch[index].id}:`, result.reason instanceof Error ? result.reason.message : result.reason);
      });
    }
    const args: string[] = ["-y", "-i", sourcePath]; for (const track of trackPaths) args.push("-i", track);
    const audioLabels: string[] = []; const filters: string[] = []; if (hasSourceAudio) { filters.push("[0:a]volume=0.35[original]"); audioLabels.push("[original]"); } trackPaths.forEach((_track, index) => audioLabels.push(`[${index + 1}:a]`)); if (audioLabels.length) filters.push(`${audioLabels.join("")}amix=inputs=${audioLabels.length}:duration=longest:dropout_transition=0,aresample=48000,apad,atrim=duration=${duration}[dubbed]`); else filters.push(`anullsrc=channel_layout=stereo:sample_rate=48000,atrim=duration=${duration}[dubbed]`);
    const subtitlePath = assPath.replace(/\\/g, "\\\\").replace(/:/g, "\\:").replace(/'/g, "\\'");
    const subtitleFilter = `subtitles='${subtitlePath}'`;
    const blurHeight = Math.max(8, Math.min(55, Number(options.blurHeight) || 28));
    const blurTop = Math.max(0, Math.min(100 - blurHeight, Number(options.blurTop) || 72));
    const blurStrength = Math.max(1, Math.min(40, Number(options.blurStrength) || 14));
    const subtitleVideoFilter = options.blurOriginalSubtitles ? `split=2[clean][blur];[blur]crop=iw:ih*${blurHeight / 100}:0:ih*${blurTop / 100},gblur=sigma=${blurStrength}[blurred];[clean][blurred]overlay=0:H*${blurTop / 100},${subtitleFilter}` : subtitleFilter;
    const videoFilter = options.flipHorizontal ? `hflip,${subtitleVideoFilter}` : subtitleVideoFilter;
    args.push("-filter_complex", filters.join(";"), "-map", "0:v:0", "-map", "[dubbed]", "-vf", videoFilter, "-c:v", "libx264", "-preset", "ultrafast", "-crf", "26", "-threads", "0", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-t", String(duration), "-movflags", "+faststart", outputPath);
    await execFileAsync("ffmpeg", args, { maxBuffer: 10 * 1024 * 1024 }); const rendered = await readFile(outputPath); const stored = await storagePut(`private/dubbed/${crypto.randomUUID()}.mp4`, rendered, "video/mp4"); return { videoUrl: await storageGetSignedUrl(stored.key), mimeType: "video/mp4", storageKey: stored.key, duration, subtitleCount: sorted.length };
  } catch (error) { const message = error instanceof Error ? error.message : "VIDEO_RENDER_FAILED"; throw new Error(message.includes("ENOENT") ? "FFMPEG_NOT_AVAILABLE" : message); } finally { await rm(working, { recursive: true, force: true }).catch(() => undefined); }
}
