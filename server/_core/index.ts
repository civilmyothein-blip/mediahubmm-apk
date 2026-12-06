import "dotenv/config";
import express from "express";
import multer from "multer";
import type { NextFunction, Request, Response } from "express";
import { createServer } from "http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerStorageProxy } from "./storageProxy";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { createCorsMiddleware } from "./cors";
import { clearLegacySessionCookie } from "./cookies";
import { transcribeMedia, synthesizeMyanmarSpeech, translateDialogueSegments, type SpeechProvider } from "../media";
import { combineVoiceoverMp3, renderDubbedVideo, type SubtitleRenderOptions } from "../render";

async function startServer() {
  const app = express();
  const server = createServer(app);
  app.use(createCorsMiddleware());
  app.use(clearLegacySessionCookie());
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 500 * 1024 * 1024 } });

  app.post("/api/media/transcribe", upload.single("file"), async (req, res) => {
    if (!req.file) return res.status(400).json({ error: "No media file was uploaded." });
    if (!req.file.mimetype.startsWith("video/") && !req.file.mimetype.startsWith("audio/")) return res.status(400).json({ error: "Only video or audio files are supported." });
    try { return res.json(await transcribeMedia(req.file.buffer, req.file.originalname, req.file.mimetype)); }
    catch (error) { const message = error instanceof Error ? error.message : "Transcription failed."; return res.status(message.includes("NOT_CONFIGURED") ? 503 : message.includes("413") ? 413 : 502).json({ error: message }); }
  });

  app.post("/api/media/translate-dialogue", async (req, res) => {
    const segments = Array.isArray(req.body?.segments) ? req.body.segments : [];
    if (!segments.length || segments.length > 80) return res.status(400).json({ error: "Provide between 1 and 80 dialogue segments." });
    if (segments.some((segment: unknown) => !segment || typeof segment !== "object" || typeof (segment as { id?: unknown }).id !== "number" || typeof (segment as { text?: unknown }).text !== "string")) return res.status(400).json({ error: "Each dialogue segment needs a numeric id and text." });
    try { return res.json({ segments: await translateDialogueSegments(segments) }); }
    catch (error) { const message = error instanceof Error ? error.message : "Dialogue translation failed."; return res.status(message.includes("NOT_CONFIGURED") ? 503 : 502).json({ error: message }); }
  });

  app.post("/api/media/voiceover", async (req, res) => {
    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
    if (!text) return res.status(400).json({ error: "Narration text is required." });
    const provider = req.body?.provider === "offline" || req.body?.provider === "gemini" ? req.body.provider as SpeechProvider : "edge";
    const defaultVoice = provider === "edge" ? "my-MM-NilarNeural" : provider === "offline" ? "my" : "Kore";
    try { return res.json(await synthesizeMyanmarSpeech(text, typeof req.body?.style === "string" ? req.body.style : "natural movie dialogue", typeof req.body?.voice === "string" ? req.body.voice : defaultVoice, provider)); }
    catch (error) { const message = error instanceof Error ? error.message : "Voice-over generation failed."; return res.status(message.includes("NOT_CONFIGURED") ? 503 : 502).json({ error: message }); }
  });

  app.post("/api/media/combine-voiceover", async (req, res) => {
    const segments = Array.isArray(req.body?.segments) ? req.body.segments : [];
    if (!segments.length || segments.length > 80) return res.status(400).json({ error: "Provide between 1 and 80 voice segments." });
    if (segments.some((item: unknown) => !item || typeof item !== "object" || typeof (item as { id?: unknown }).id !== "number" || typeof (item as { start?: unknown }).start !== "number")) return res.status(400).json({ error: "Each voice segment needs id and start." });
    try { return res.json(await combineVoiceoverMp3(segments, Number(req.body?.duration) || undefined)); }
    catch (error) { const message = error instanceof Error ? error.message : "TTS MP3 combination failed."; return res.status(message === "NO_TTS_AUDIO_AVAILABLE" ? 422 : 502).json({ error: message }); }
  });

  app.post("/api/media/render-dubbed", upload.single("file"), async (req, res) => {
    if (!req.file) return res.status(400).json({ error: "No movie file was uploaded." });
    if (!req.file.mimetype.startsWith("video/")) return res.status(400).json({ error: "A video file is required." });
    let segments: unknown;
    try { segments = JSON.parse(typeof req.body?.segments === "string" ? req.body.segments : "[]"); } catch { return res.status(400).json({ error: "The dubbed dialogue list is not valid JSON." }); }
    if (!Array.isArray(segments) || segments.length > 80) return res.status(400).json({ error: "Provide no more than 80 dubbed dialogue segments." });
    if (segments.some((item: unknown) => !item || typeof item !== "object" || typeof (item as { id?: unknown }).id !== "number" || typeof (item as { myanmar?: unknown }).myanmar !== "string" || typeof (item as { start?: unknown }).start !== "number")) return res.status(400).json({ error: "Each dubbed segment needs id, start, and myanmar text." });
    let subtitleOptions: SubtitleRenderOptions = { fontFamily: "Noto Sans Myanmar", fontSize: 22, positionY: 86, blurOriginalSubtitles: false, blurTop: 72, blurHeight: 28, blurStrength: 14, preserveOriginalAudio: false, flipHorizontal: false, previewHeight: 220 };
    try {
      const parsed = JSON.parse(typeof req.body?.subtitleOptions === "string" ? req.body.subtitleOptions : "{}");
      const fonts = ["Noto Sans Myanmar", "DejaVu Sans", "Liberation Sans"] as const;
      if (fonts.includes(parsed.fontFamily)) { const blurHeight = Math.max(8, Math.min(55, Number(parsed.blurHeight) || 28)); subtitleOptions = { fontFamily: parsed.fontFamily, fontSize: Math.max(12, Math.min(42, Number(parsed.fontSize) || 22)), positionY: Math.max(8, Math.min(92, Number(parsed.positionY) || 86)), blurOriginalSubtitles: parsed.blurOriginalSubtitles === true, blurTop: Math.max(0, Math.min(100 - blurHeight, Number(parsed.blurTop) || 72)), blurHeight, blurStrength: Math.max(1, Math.min(40, Number(parsed.blurStrength) || 14)), preserveOriginalAudio: parsed.preserveOriginalAudio === true, flipHorizontal: parsed.flipHorizontal === true, previewHeight: Math.max(120, Math.min(600, Number(parsed.previewHeight) || 220)) }; }
    } catch { /* use safe defaults */ }
    try { return res.json(await renderDubbedVideo(req.file.buffer, req.file.originalname, segments as Parameters<typeof renderDubbedVideo>[2], subtitleOptions)); }
    catch (error) { const message = error instanceof Error ? error.message : "Video rendering failed."; return res.status(message.includes("FFMPEG_NOT_AVAILABLE") ? 503 : message.includes("STORAGE") ? 503 : 502).json({ error: message }); }
  });

  registerStorageProxy(app);
  registerOAuthRoutes(app);
  app.get("/api/health", (_req, res) => res.json({ ok: true, timestamp: Date.now() }));
  app.use("/api/trpc", createExpressMiddleware({ router: appRouter, createContext }));
  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") return res.status(413).json({ error: "Movie file က 500MB ထက်မကျော်ရပါ။ ခဏတို movie clip တစ်ခုရွေးပါ။" });
      return res.status(400).json({ error: `Movie upload မအောင်မြင်ပါ (${error.code})` });
    }
    console.error("[api] unhandled request error", error);
    return res.status(500).json({ error: "Server request မအောင်မြင်ပါ။ ခဏနေ ပြန်စမ်းပါ။" });
  });
  const port = parseInt(process.env.PORT || "3000");
  server.listen(port, () => console.log("[api] server listening"));
}

startServer().catch(() => console.error("[api] server failed to start"));
