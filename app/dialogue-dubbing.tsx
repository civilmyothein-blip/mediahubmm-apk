import * as ImagePicker from "expo-image-picker";
import { useAudioPlayer } from "expo-audio";
import { useVideoPlayer, VideoView } from "expo-video";
import { useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Linking, PanResponder, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { MEDIAHUB, PrimaryButton, ScreenHeader, SecondaryButton, StatusPill } from "@/components/mediahub/ui";
import { combineVoiceoverMp3, generateVoiceover, renderDubbedVideo, saveVoiceoverMp3, translateDialogueSegments, transcribeSelectedMedia, type DialogueTranslation, type SpeechProvider, type SubtitleRenderOptions } from "@/lib/media";

const VOICES: { label: string; provider: SpeechProvider; voice: string }[] = [
  { label: "Edge Nilar · Free", provider: "edge", voice: "my-MM-NilarNeural" },
  { label: "Edge Thiha · Free", provider: "edge", voice: "my-MM-ThihaNeural" },
  { label: "Offline · Local engine", provider: "offline", voice: "my" },
  { label: "Google · Optional", provider: "gemini", voice: "Kore" },
];
type WorkingLine = DialogueTranslation & { audioUrl?: string; audioDataUrl?: string; audioMimeType?: string; storageKey?: string | null; savedAudioUri?: string; savedAudioName?: string; state: "ready" | "translated" | "voiced" | "skipped" };

function stamp(seconds?: number) {
  const total = Math.max(0, Math.round(seconds ?? 0));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function scriptText(lines: WorkingLine[], field: "original" | "myanmar") {
  return lines.map((line) => `${stamp(line.start)} — ${stamp(line.end)}\n${line[field]}`).join("\n\n");
}

export default function DialogueDubbingScreen() {
  const [video, setVideo] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [lines, setLines] = useState<WorkingLine[]>([]);
  const [voice, setVoice] = useState(VOICES[0]);
  const [selectedAudio, setSelectedAudio] = useState<string>();
  const [busy, setBusy] = useState<"idle" | "transcribe" | "translate" | "voice" | "render">("idle");
  const [notice, setNotice] = useState("");
  const [finalVideoUrl, setFinalVideoUrl] = useState<string>();
  const [combinedAudio, setCombinedAudio] = useState<{ audioUrl?: string; audioDataUrl?: string; storageKey?: string | null; duration?: number; savedAudioUri?: string; savedAudioName?: string }>();
  const [subtitleOptions, setSubtitleOptions] = useState<SubtitleRenderOptions>({ fontFamily: "Noto Sans Myanmar", fontSize: 22, positionY: 86, blurOriginalSubtitles: false, blurTop: 72, blurHeight: 28, blurStrength: 14, preserveOriginalAudio: false, flipHorizontal: false, previewHeight: 220 });

  const progressLabel = busy === "transcribe" ? "Dialogue scan" : busy === "translate" ? "Myanmar translation" : busy === "voice" ? "Myanmar voice generation" : busy === "render" ? "Movie render" : finalVideoUrl ? "Completed" : "Ready";

  async function pickVideo() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) { setNotice("Movie dialogue ဖတ်ရန် media permission လိုအပ်ပါတယ်။"); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Videos, videoMaxDuration: 60 * 60, quality: 1 });
    if (!result.canceled) { setVideo(result.assets[0]); setLines([]); setCombinedAudio(undefined); setFinalVideoUrl(undefined); setNotice("Movie ရွေးပြီးပါပြီ။ Dialogue scan ကို စတင်နိုင်ပါတယ်။"); }
  }

  async function scanDialogue() {
    if (!video) { setNotice("အရင်ဆုံး movie/video တစ်ခုရွေးပါ။"); return; }
    setBusy("transcribe"); setNotice("");
    try {
      const result = await transcribeSelectedMedia(video);
      const prepared = result.segments.filter((segment) => segment.text.trim()).map((segment, index) => ({ id: segment.id ?? index + 1, start: segment.start, end: segment.end, original: segment.text, myanmar: "ဘာသာပြန်ရန် စောင့်နေသည်...", state: "ready" as const }));
      if (!prepared.length) throw new Error("ဒီ video ထဲမှာ စကားပြော dialogue မတွေ့ပါ။ အသံပါတဲ့ movie clip ကို ပြန်ရွေးပါ။");
      setLines(prepared);
      setNotice(`${prepared.length} dialogue lines တွေ့ပါပြီ။ Myanmar translate ကို ဆက်လုပ်ပါ။`);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Dialogue scan မအောင်မြင်ပါ။"); }
    finally { setBusy("idle"); }
  }

  async function translateAll() {
    if (!lines.length) { setNotice("အရင်ဆုံး Dialogue scan လုပ်ပါ။"); return; }
    setBusy("translate"); setNotice("");
    try {
      const translated = await translateDialogueSegments(lines.map(({ id, start, end, original }) => ({ id, start, end, text: original })));
      setLines(translated.map((line) => ({ ...line, state: "translated" })));
      setNotice("Myanmar dialogue ပြန်ပြီးပါပြီ။ စာကြောင်းတိုင်းကို ပြန်ပြင်နိုင်ပါတယ်။");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Myanmar translation မအောင်မြင်ပါ။"); }
    finally { setBusy("idle"); }
  }

  async function generateMissingVoiceTracks(sourceLines: WorkingLine[]) {
    const pending = sourceLines.filter((line) => line.myanmar?.trim() && !line.myanmar.includes("စောင့်နေ") && !line.audioUrl && !line.audioDataUrl && !line.storageKey);
    if (!pending.length) return sourceLines;
    let generated = sourceLines;
    let completed = sourceLines.length - pending.length;
    let skipped = 0;
    setNotice(`Myanmar voice ဖန်တီးနေပါတယ်... ${completed} lines ready`);
    // Keep concurrency limited to avoid Edge TTS throttling while avoiding
    // the very slow one-line-at-a-time behavior.
    for (let index = 0; index < pending.length; index += 2) {
      const batch = pending.slice(index, index + 2);
      await Promise.allSettled(batch.map(async (line) => {
        try {
          const result = await generateVoiceover(line.myanmar, "natural movie dialogue, emotionally appropriate and clear", voice.voice, voice.provider);
          generated = generated.map((item) => item.id === line.id ? { ...item, audioUrl: result.audioUrl, audioDataUrl: result.audioDataUrl, audioMimeType: result.mimeType ?? "audio/mpeg", storageKey: result.storageKey, state: "voiced" } : item);
          setLines((current) => current.map((item) => item.id === line.id ? { ...item, audioUrl: result.audioUrl, audioDataUrl: result.audioDataUrl, audioMimeType: result.mimeType ?? "audio/mpeg", storageKey: result.storageKey, state: "voiced" } : item));
          completed += 1;
        } catch {
          skipped += 1;
          generated = generated.map((item) => item.id === line.id ? { ...item, state: "skipped" } : item);
          setLines((current) => current.map((item) => item.id === line.id ? { ...item, state: "skipped" } : item));
        }
        setNotice(`Myanmar voice ဖန်တီးနေပါတယ်... ${completed} lines ready${skipped ? ` · ${skipped} lines skipped` : ""}`);
      }));
    }
    return generated;
  }

  async function voiceAll() {
    if (!lines.some((line) => line.myanmar && !line.myanmar.includes("စောင့်နေ"))) { setNotice("အရင်ဆုံး Myanmar translation ပြုလုပ်ပါ။"); return; }
    setBusy("voice"); setNotice("Myanmar voice ဖန်တီးနေပါတယ်...");
    try {
      const generated = await generateMissingVoiceTracks(lines);
      const ready = generated.filter((line) => line.audioUrl || line.audioDataUrl || line.storageKey).length;
      const skipped = generated.length - ready;
      setNotice(`${ready} voice lines အဆင်သင့်ဖြစ်ပါပြီ။ ${skipped ? `${skipped} lines ကို ကျော်ထားပါတယ်။` : ""}`);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Dialogue voice generation မအောင်မြင်ပါ။"); }
    finally { setBusy("idle"); }
  }

  function updateMyanmar(id: number, myanmar: string) { setLines((current) => current.map((line) => line.id === id ? { ...line, myanmar, state: "translated" } : line)); }
  function play(url?: string) { if (url) setSelectedAudio(url); }
  async function combineAllTts(linesToCombine = lines) {
    const ready = linesToCombine.filter((line) => line.audioUrl || line.audioDataUrl || line.storageKey);
    if (!ready.length) throw new Error("သိမ်းရန် TTS voice line မရှိပါ။");
    const combined = await combineVoiceoverMp3(ready, video?.duration ? video.duration / 1000 : undefined);
    const name = `mediahubmm-all-tts-${Date.now()}.mp3`;
    const savedAudioUri = await saveVoiceoverMp3({ audioUrl: combined.audioUrl, audioDataUrl: combined.audioDataUrl }, name);
    const next = { ...combined, savedAudioUri, savedAudioName: name };
    setCombinedAudio(next);
    setNotice(`TTS line ${ready.length} ကြောင်းကို MP3 တစ်ဖိုင်တည်းအဖြစ် ပေါင်းပြီး သိမ်းပြီးပါပြီ။`);
    return next;
  }
  async function copyScript(label: string, field: "original" | "myanmar") {
    if (Platform.OS !== "web" || typeof navigator === "undefined" || !navigator.clipboard) { setNotice("Script copy ကို Web Preview browser မှာသာ အသုံးပြုနိုင်ပါတယ်။"); return; }
    try { await navigator.clipboard.writeText(scriptText(lines, field)); setNotice(`${label} copy ပြီးပါပြီ။ အခြား translator/editor ထဲ Paste လုပ်နိုင်ပါတယ်။`); }
    catch { setNotice("Clipboard permission မရပါ။ Browser address bar ဘေးက permission ကို Allow လုပ်ပါ။"); }
  }

  async function renderFinalVideo() {
    if (!video) { setNotice("အရင်ဆုံး movie ကိုရွေးပါ။"); return; }
    setFinalVideoUrl(undefined);
    try {
      let renderLines = lines;
      if (lines.some((line) => !line.audioUrl && !line.audioDataUrl && !line.storageKey && line.myanmar?.trim() && !line.myanmar.includes("စောင့်နေ"))) {
        setBusy("voice"); setNotice("မပြည့်သေးတဲ့ dialogue voice ကို အရင် generate လုပ်နေပါတယ်...");
        try {
          renderLines = await generateMissingVoiceTracks(lines);
        } catch {
          renderLines = lines.map((line) => ({ ...line, state: line.audioUrl || line.audioDataUrl || line.storageKey ? line.state : "skipped" as const }));
          setNotice("မရတဲ့ voice lines တွေကို ကျော်ပြီး original movie audio နဲ့ render ဆက်လုပ်နေပါတယ်...");
        }
      }
      const ready = renderLines.filter((line) => line.audioUrl || line.audioDataUrl || line.savedAudioUri || line.storageKey);
      const combined = combinedAudio?.audioUrl || combinedAudio?.audioDataUrl ? combinedAudio : await combineAllTts(ready);
      setBusy("render"); setNotice(`TTS MP3 တစ်ဖိုင်နဲ့ final MP4 render လုပ်နေပါတယ်။ မပြီးသေးတဲ့ lines ကို ကျော်ထားပါတယ်...`);
      const audioSegment = { id: -1, start: 0, end: combined.duration ?? (video.duration ? video.duration / 1000 : Math.max(...ready.map((line) => line.end ?? 0), 1)), original: "", myanmar: "", audioUrl: combined.audioUrl, audioDataUrl: combined.audioDataUrl, storageKey: combined.storageKey };
      const subtitleLines = ready.map((line) => ({ ...line, audioUrl: undefined, audioDataUrl: undefined, storageKey: null }));
      const result = await renderDubbedVideo(video, [...subtitleLines, audioSegment], subtitleOptions);
      setFinalVideoUrl(result.videoUrl); setNotice(`ပြီးပါပြီ။ ${ready.length} voice lines ပါတဲ့ final MP4 ကို download လုပ်နိုင်ပါပြီ။`);
    }
    catch (error) { setNotice(error instanceof Error ? error.message : "Final video render မအောင်မြင်ပါ။"); }
    finally { setBusy("idle"); }
  }

  return (
    <ScreenContainer edges={["top", "left", "right"]}>
      <FlatList
        data={["dialogue-dubbing"]}
        keyExtractor={(item) => item}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        renderItem={() => <View>
        <ScreenHeader title="Dialogue Dubbing" subtitle="Movie dialogue ကို မြန်မာစကားပြော video အဖြစ် ပြောင်းပါ" right={<StatusPill label="STUDIO" tone="red" />} />
        <View style={styles.hero}><Text style={styles.eyebrow}>MOVIE → MYANMAR DUB</Text><Text style={styles.heroTitle}>Recap မဟုတ်ပါ။ Dialogue ကိုပဲ ဘာသာပြန်ပြီး ပြန်ပြောမယ်။</Text><Text style={styles.heroCopy}>အသံဖိုင်ထဲက စကားပြော lines တွေကို timing နဲ့အတူ ဖတ်၊ ဘာသာပြန်၊ voice generate လုပ်ပါ။</Text></View>
        <View style={styles.card}><Text style={styles.label}>01 / SOURCE MOVIE</Text><Pressable onPress={pickVideo} style={styles.source}><Text style={styles.sourceIcon}>+</Text><View style={{ flex: 1 }}><Text style={styles.sourceTitle}>{video?.fileName ?? "Movie/video ရွေးပါ"}</Text><Text style={styles.sourceMeta}>{video ? "Ready to scan dialogue" : "MP4, MOV · movie clip တစ်ခုရွေးပါ"}</Text></View><Text style={styles.browse}>BROWSE</Text></Pressable><SecondaryButton label={busy === "transcribe" ? "Scanning dialogue..." : "Scan movie dialogue"} icon="graphic-eq" onPress={scanDialogue} /><Text style={styles.help}>အရင်ဆုံး transcription လုပ်ပြီး timing ပါတဲ့ dialogue lines ထုတ်ပါမယ်။</Text></View>
        <View style={styles.card}><View style={styles.row}><Text style={styles.label}>02 / TRANSLATE</Text><StatusPill label={`${lines.length} LINES`} tone={lines.length ? "cyan" : "muted"} /></View><PrimaryButton label={busy === "translate" ? "Translating Myanmar..." : "Translate to Myanmar"} icon="translate" onPress={translateAll} disabled={busy !== "idle"} /><Text style={styles.help}>AI translation ပြီးရင် dialogue တစ်ကြောင်းချင်းစီကို သင်ကိုယ်တိုင် ပြန်ပြင်နိုင်ပါတယ်။</Text></View>
        {lines.length > 0 ? <View style={styles.card}><View style={styles.row}><Text style={styles.label}>DIALOGUE TIMELINE</Text><StatusPill label="EDITABLE" tone="cyan" /></View><View style={styles.copyRow}><SecondaryButton label="Copy source script" icon="content-copy" onPress={() => void copyScript("Source script", "original")} /><SecondaryButton label="Copy Myanmar script" icon="content-copy" onPress={() => void copyScript("Myanmar script", "myanmar")} /></View>{lines.map((line) => <View key={line.id} style={styles.line}><View style={styles.lineTop}><Text style={styles.time}>{stamp(line.start)} — {stamp(line.end)}</Text><StatusPill label={line.state.toUpperCase()} tone={line.state === "voiced" ? "cyan" : line.state === "translated" ? "amber" : line.state === "skipped" ? "red" : "muted"} /></View><Text style={styles.original}>{line.original}</Text><TextInput value={line.myanmar} onChangeText={(value) => updateMyanmar(line.id, value)} multiline placeholder="Myanmar dialogue" placeholderTextColor={MEDIAHUB.muted} style={styles.translation} />{line.audioUrl || line.audioDataUrl ? <SecondaryButton label="Play this Myanmar line" icon="play-arrow" onPress={() => play(line.audioUrl ?? line.audioDataUrl)} /> : null}</View>)}</View> : null}
        <View style={styles.card}><Text style={styles.label}>03 / MYANMAR VOICE TRACK</Text><View style={styles.voiceRow}>{VOICES.map((item) => <Pressable key={item.label} onPress={() => setVoice(item)} style={[styles.voice, voice.label === item.label && styles.voiceSelected]}><Text style={[styles.voiceText, voice.label === item.label && styles.voiceTextSelected]}>{item.label}</Text></Pressable>)}</View><PrimaryButton label={busy === "voice" ? "Generating dialogue voices..." : "Generate all Myanmar dialogue voices"} icon="record-voice-over" onPress={voiceAll} disabled={busy !== "idle" || !lines.length} /><SecondaryButton label={combinedAudio ? "All TTS MP3 saved ✓" : "Combine & save all TTS as one MP3"} icon="download" onPress={() => { if (busy === "idle" && lines.some((line) => line.audioUrl || line.audioDataUrl || line.storageKey)) void combineAllTts(); }} /><Text style={styles.help}>စာကြောင်းတိုင်းကို file ခွဲမသိမ်းပါ။ အောင်မြင်တဲ့ TTS အားလုံးကို timing အတိုင်း MP3 တစ်ဖိုင်တည်းအဖြစ် ပေါင်းပြီး movie render မှာ ထည့်ပါမယ်။ မအောင်မြင်တဲ့ line တွေကို ကျော်ပါမယ်။</Text></View>
        <View style={styles.renderCard}><Text style={styles.label}>04 / MOVIE PREVIEW & SUBTITLE EDITOR</Text><Text style={styles.renderTitle}>Movie frame ပေါ်မှာ တိုက်ရိုက်ချိန်ပါ</Text><MovieSubtitlePreview videoUri={video?.uri} aspectRatio={video?.width && video?.height ? video.width / video.height : 16 / 9} subtitle={lines[0]?.myanmar?.includes("စောင့်နေ") ? "မြန်မာစာတန်းထိုး preview" : (lines[0]?.myanmar || "မြန်မာစာတန်းထိုး preview")} options={subtitleOptions} onChange={setSubtitleOptions} /><Text style={styles.renderCopy}>Preview နဲ့ final MP4 နှစ်ခုလုံးမှာ တူညီတဲ့ aspect ratio နဲ့ subtitle size ကို အသုံးပြုပါမယ်။</Text><Text style={styles.controlLabel}>Font</Text><View style={styles.choiceRow}>{(["Noto Sans Myanmar", "DejaVu Sans", "Liberation Sans"] as const).map((font) => <Pressable key={font} onPress={() => setSubtitleOptions((current) => ({ ...current, fontFamily: font }))} style={[styles.choice, subtitleOptions.fontFamily === font && styles.choiceSelected]}><Text style={styles.choiceText}>{font}</Text></Pressable>)}</View><Text style={styles.controlLabel}>Font size: {subtitleOptions.fontSize}px</Text><View style={styles.choiceRow}>{[14, 16, 18, 22, 26, 30, 36].map((size) => <Pressable key={size} onPress={() => setSubtitleOptions((current) => ({ ...current, fontSize: size }))} style={[styles.sizeChoice, subtitleOptions.fontSize === size && styles.choiceSelected]}><Text style={styles.choiceText}>{size}</Text></Pressable>)}</View><Pressable onPress={() => setSubtitleOptions((current) => ({ ...current, preserveOriginalAudio: !current.preserveOriginalAudio }))} style={[styles.blurToggle, !subtitleOptions.preserveOriginalAudio && styles.choiceSelected]}><Text style={styles.choiceText}>{subtitleOptions.preserveOriginalAudio ? "Original audio ON" : "Original audio OFF · Myanmar voice only"}</Text></Pressable><Pressable onPress={() => setSubtitleOptions((current) => ({ ...current, flipHorizontal: !current.flipHorizontal }))} style={[styles.blurToggle, subtitleOptions.flipHorizontal && styles.choiceSelected]}><Text style={styles.choiceText}>{subtitleOptions.flipHorizontal ? "✓ TikTok horizontal flip ON" : "TikTok horizontal flip OFF"}</Text></Pressable><Text style={styles.help}>Original audio ကို ပိတ်ထားရင် Myanmar voice track သာ အသုံးပြုပါမယ်။ TikTok flip ကိုဖွင့်ရင် video ပုံရိပ်သာ ပြောင်းပြန်လှန်ပြီး subtitle စာကို မလှန်ပါ။</Text><Pressable onPress={() => setSubtitleOptions((current) => ({ ...current, blurOriginalSubtitles: !current.blurOriginalSubtitles }))} style={[styles.blurToggle, subtitleOptions.blurOriginalSubtitles && styles.choiceSelected]}><Text style={styles.choiceText}>{subtitleOptions.blurOriginalSubtitles ? "✓ Original subtitle blur ON" : "Original subtitle blur OFF"}</Text></Pressable>{subtitleOptions.blurOriginalSubtitles ? <><Text style={styles.controlLabel}>Blur position</Text><View style={styles.choiceRow}>{[0, 20, 40, 60, 72].map((top) => <Pressable key={top} onPress={() => setSubtitleOptions((current) => ({ ...current, blurTop: Math.min(top, 100 - current.blurHeight) }))} style={[styles.sizeChoice, subtitleOptions.blurTop === top && styles.choiceSelected]}><Text style={styles.choiceText}>{top === 0 ? "အပေါ်" : top === 72 ? "အောက်" : `နေရာ ${top}`}</Text></Pressable>)}</View><Text style={styles.controlLabel}>Blur area အမြင့်: {subtitleOptions.blurHeight}</Text><View style={styles.choiceRow}>{[12, 20, 28, 38, 50].map((height) => <Pressable key={height} onPress={() => setSubtitleOptions((current) => ({ ...current, blurHeight: height, blurTop: Math.min(current.blurTop, 100 - height) }))} style={[styles.sizeChoice, subtitleOptions.blurHeight === height && styles.choiceSelected]}><Text style={styles.choiceText}>{height}</Text></Pressable>)}</View><Text style={styles.controlLabel}>Blur strength: {subtitleOptions.blurStrength}</Text><View style={styles.choiceRow}>{[5, 10, 14, 22, 32].map((strength) => <Pressable key={strength} onPress={() => setSubtitleOptions((current) => ({ ...current, blurStrength: strength }))} style={[styles.sizeChoice, subtitleOptions.blurStrength === strength && styles.choiceSelected]}><Text style={styles.choiceText}>{strength}</Text></Pressable>)}</View></> : null}<Text style={styles.help}>Preview ပေါ်က blur box ကို လက်နဲ့ ဆွဲရွှေ့နိုင်ပြီး အောက်အစွန်းကို ဆွဲရင် အမြင့် ပြောင်းနိုင်ပါတယ်။ Subtitle စာကိုလည်း ဆွဲရွှေ့နိုင်ပါတယ်။ Final MP4 render မှာ ဒီ setting အတိုင်း အသုံးချပါမယ်။</Text><Text style={styles.label}>05 / FINAL VIDEO</Text><Text style={styles.renderTitle}>Myanmar dubbed video render</Text><Text style={styles.renderCopy}>Original dialogue ကို mute လုပ်ပြီး Myanmar voice ကို timestamp အတိုင်းထည့်ကာ Myanmar subtitle ကို video ထဲမှာ burn-in လုပ်ပါမယ်။</Text><PrimaryButton label={busy === "render" ? "Rendering final MP4..." : "Create final Myanmar video"} icon="movie" onPress={renderFinalVideo} disabled={busy !== "idle" || !lines.length || !video} /><StatusPill label={finalVideoUrl ? "READY TO DOWNLOAD" : "RENDER WHEN VOICED"} tone={finalVideoUrl ? "cyan" : "amber"} />{finalVideoUrl ? <SecondaryButton label="Download final MP4" icon="download" onPress={() => void Linking.openURL(finalVideoUrl)} /> : null}</View>
        {selectedAudio ? <AudioPreviewButton url={selectedAudio} /> : null}<View style={styles.progressCard}><View style={styles.row}><Text style={styles.progressLabel}>{progressLabel}</Text><StatusPill label={busy === "idle" ? "READY" : "WORKING"} tone={busy === "idle" ? "cyan" : "amber"} /></View><View style={styles.progressTrack}><View style={[styles.progressFill, { width: busy === "idle" ? "100%" : "55%" }]} /></View></View>{busy !== "idle" ? <ActivityIndicator color={MEDIAHUB.cyan} style={{ marginTop: 12 }} /> : null}{notice ? <Text style={styles.notice}>{notice}</Text> : null}
        </View>}
      />
    </ScreenContainer>
  );
}

function MovieSubtitlePreview({ videoUri, aspectRatio, subtitle, options, onChange }: { videoUri?: string; aspectRatio: number; subtitle: string; options: SubtitleRenderOptions; onChange: (options: SubtitleRenderOptions) => void }) {
  const player = useVideoPlayer(videoUri ?? null, (currentPlayer) => { currentPlayer.loop = true; currentPlayer.muted = true; currentPlayer.play(); });
  // Refs keep the PanResponder (created once) reading fresh values, and the
  // measured height makes drag math correct for 9:16 as well as 16:9.
  const heightRef = useRef(220);
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const dragRef = useRef<{ mode: "subtitle" | "blur-move" | "blur-resize"; startPositionY: number; startBlurTop: number; startBlurHeight: number } | null>(null);

  const panResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_event, gestureState) => Math.abs(gestureState.dy) > 4,
    onPanResponderGrant: (event) => {
      const current = optionsRef.current;
      const height = Math.max(1, heightRef.current);
      const touchY = event.nativeEvent.locationY;
      const blurTopPx = (current.blurTop / 100) * height;
      const blurBottomPx = ((current.blurTop + current.blurHeight) / 100) * height;
      // Touching inside the blur band moves it; grabbing its bottom edge
      // (last 24px) resizes its height; anywhere else drags the subtitle.
      let mode: "subtitle" | "blur-move" | "blur-resize" = "subtitle";
      if (current.blurOriginalSubtitles && touchY >= blurTopPx && touchY <= blurBottomPx) {
        mode = touchY >= blurBottomPx - 24 ? "blur-resize" : "blur-move";
      }
      dragRef.current = { mode, startPositionY: current.positionY, startBlurTop: current.blurTop, startBlurHeight: current.blurHeight };
    },
    onPanResponderMove: (_event, gestureState) => {
      const drag = dragRef.current;
      if (!drag) return;
      const current = optionsRef.current;
      const dyPct = (gestureState.dy / Math.max(1, heightRef.current)) * 100;
      if (drag.mode === "blur-move") {
        const blurTop = Math.max(0, Math.min(100 - current.blurHeight, drag.startBlurTop + dyPct));
        onChangeRef.current({ ...current, blurTop: Math.round(blurTop * 10) / 10 });
      } else if (drag.mode === "blur-resize") {
        const blurHeight = Math.max(6, Math.min(100 - current.blurTop, drag.startBlurHeight + dyPct));
        onChangeRef.current({ ...current, blurHeight: Math.round(blurHeight * 10) / 10 });
      } else {
        const positionY = Math.max(8, Math.min(92, drag.startPositionY + dyPct));
        onChangeRef.current({ ...current, positionY: Math.round(positionY * 10) / 10 });
      }
    },
    onPanResponderRelease: () => { dragRef.current = null; },
    onPanResponderTerminate: () => { dragRef.current = null; },
    // Let the surrounding list take over when it needs to scroll.
    // Rejecting this request triggers the RN warning:
    // "ScrollView doesn't take rejection well - scrolls anyway".
    onPanResponderTerminationRequest: () => true,
  }), []);

  return (
    <View
      style={[styles.moviePreview, { aspectRatio }]}
      onLayout={(event) => {
        const height = event.nativeEvent.layout.height;
        heightRef.current = height;
        // Keep previewHeight truthful so the ASS font size in the final
        // render matches what is shown here.
        if (Math.abs(optionsRef.current.previewHeight - height) > 2) {
          onChangeRef.current({ ...optionsRef.current, previewHeight: Math.round(height) });
        }
      }}
      {...panResponder.panHandlers}
    >
      <VideoView player={player} style={[styles.movieVideo, options.flipHorizontal && { transform: [{ scaleX: -1 }] }]} nativeControls={false} contentFit="contain" />
      {options.blurOriginalSubtitles ? (
        <View style={[styles.blurBand, { top: `${options.blurTop}%`, height: `${options.blurHeight}%` }]} pointerEvents="none">
          <Text style={styles.blurLabel}>ORIGINAL SUBTITLE BLUR · ↕ ဆွဲရွှေ့ပါ</Text>
          <View style={styles.blurHandle} />
        </View>
      ) : null}
      <Text pointerEvents="none" style={[styles.draggableSubtitle, { top: `${options.positionY}%`, fontSize: options.fontSize, fontFamily: options.fontFamily === "Noto Sans Myanmar" ? undefined : options.fontFamily }]}>{subtitle}</Text>
      {!videoUri ? <View style={styles.previewEmpty} pointerEvents="none"><Text style={styles.previewEmptyText}>Movie ရွေးပြီးရင် ဒီနေရာမှာ video preview ပြပါမယ်</Text></View> : null}
    </View>
  );
}

function AudioPreviewButton({ url }: { url: string }) {
  if (Platform.OS === "web") {
    return <SecondaryButton label="Play selected Myanmar line" icon="play-arrow" onPress={() => { if (typeof Audio !== "undefined") void new Audio(url).play(); }} />;
  }
  return <NativeAudioPreviewButton url={url} />;
}

function NativeAudioPreviewButton({ url }: { url: string }) {
  const player = useAudioPlayer(url);
  return <SecondaryButton label="Play selected Myanmar line" icon="play-arrow" onPress={() => player.play()} />;
}

const styles = StyleSheet.create({
  content: { paddingBottom: 40 }, hero: { marginHorizontal: 20, borderRadius: 22, backgroundColor: MEDIAHUB.redSoft, borderColor: "#69333B", borderWidth: 1, padding: 18 }, eyebrow: { color: "#FFB1B4", fontSize: 10, fontWeight: "800", letterSpacing: 1.1 }, heroTitle: { color: MEDIAHUB.text, fontSize: 21, lineHeight: 28, fontWeight: "800", marginTop: 14 }, heroCopy: { color: "#E2A9AD", fontSize: 13, lineHeight: 20, marginTop: 8 }, card: { marginHorizontal: 20, marginTop: 14, borderRadius: 22, backgroundColor: MEDIAHUB.surface, borderColor: MEDIAHUB.border, borderWidth: 1, padding: 18, gap: 12 }, label: { color: MEDIAHUB.red, fontSize: 10, fontWeight: "800", letterSpacing: 1.1 }, row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" }, copyRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 }, source: { flexDirection: "row", alignItems: "center", gap: 11, padding: 12, borderRadius: 16, backgroundColor: MEDIAHUB.surfaceAlt, borderColor: MEDIAHUB.border, borderWidth: 1 }, sourceIcon: { color: MEDIAHUB.text, backgroundColor: MEDIAHUB.red, width: 40, height: 40, borderRadius: 12, textAlign: "center", textAlignVertical: "center", fontSize: 26 }, sourceTitle: { color: MEDIAHUB.text, fontWeight: "700", fontSize: 13 }, sourceMeta: { color: MEDIAHUB.muted, fontSize: 11, marginTop: 4 }, browse: { color: "#FFB1B4", fontSize: 10, fontWeight: "800" }, help: { color: MEDIAHUB.muted, fontSize: 12, lineHeight: 18 }, line: { borderTopColor: MEDIAHUB.border, borderTopWidth: 1, paddingTop: 13, gap: 8 }, lineTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" }, time: { color: MEDIAHUB.cyan, fontSize: 11, fontWeight: "700" }, original: { color: MEDIAHUB.muted, fontSize: 12, lineHeight: 18 }, translation: { minHeight: 56, color: MEDIAHUB.text, backgroundColor: MEDIAHUB.surfaceAlt, borderColor: "#42505A", borderWidth: 1, borderRadius: 12, padding: 11, fontSize: 14, lineHeight: 22, textAlignVertical: "top" }, voiceRow: { flexDirection: "row", gap: 8 }, voice: { flex: 1, borderRadius: 12, paddingVertical: 12, alignItems: "center", backgroundColor: MEDIAHUB.surfaceAlt, borderColor: MEDIAHUB.border, borderWidth: 1 }, voiceSelected: { backgroundColor: MEDIAHUB.cyanSoft, borderColor: MEDIAHUB.cyan }, voiceText: { color: MEDIAHUB.muted, fontWeight: "700", fontSize: 12 }, voiceTextSelected: { color: MEDIAHUB.cyan }, renderCard: { marginHorizontal: 20, marginTop: 14, borderRadius: 22, backgroundColor: "#2B241B", borderColor: "#6A4A27", borderWidth: 1, padding: 18, gap: 10 }, moviePreview: { width: "100%", borderRadius: 14, overflow: "hidden", backgroundColor: "#111820", position: "relative" }, movieVideo: { width: "100%", height: "100%" }, draggableSubtitle: { position: "absolute", left: 12, right: 12, color: "#FFFFFF", textAlign: "center", textShadowColor: "#000000", textShadowRadius: 3, fontWeight: "700" }, blurBand: { position: "absolute", left: 0, right: 0, height: "28%", backgroundColor: "rgba(20,24,30,0.72)", justifyContent: "center", alignItems: "center", borderColor: "rgba(45,212,191,0.85)", borderWidth: 1, borderStyle: "dashed" }, blurHandle: { position: "absolute", bottom: 3, width: 56, height: 5, borderRadius: 3, backgroundColor: "rgba(45,212,191,0.95)" }, blurLabel: { color: "#D6B98D", fontSize: 10, fontWeight: "800" }, previewEmpty: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", padding: 20 }, previewEmptyText: { color: MEDIAHUB.muted, textAlign: "center", fontSize: 12 }, blurToggle: { borderRadius: 10, paddingVertical: 11, paddingHorizontal: 12, backgroundColor: MEDIAHUB.surfaceAlt, borderColor: MEDIAHUB.border, borderWidth: 1, alignItems: "center" }, renderTitle: { color: MEDIAHUB.text, fontSize: 17, fontWeight: "800" }, renderCopy: { color: "#D6B98D", fontSize: 13, lineHeight: 20 }, subtitlePreview: { minHeight: 120, borderRadius: 14, backgroundColor: "#111820", justifyContent: "center", alignItems: "center", padding: 16 }, previewSubtitle: { color: "#FFFFFF", textAlign: "center", textShadowColor: "#000000", textShadowRadius: 3, fontWeight: "700" }, controlLabel: { color: "#D6B98D", fontSize: 12, fontWeight: "700", marginTop: 4 }, choiceRow: { flexDirection: "row", flexWrap: "wrap", gap: 7 }, choice: { borderRadius: 10, paddingVertical: 9, paddingHorizontal: 10, backgroundColor: MEDIAHUB.surfaceAlt, borderColor: MEDIAHUB.border, borderWidth: 1 }, sizeChoice: { minWidth: 48, borderRadius: 10, paddingVertical: 9, paddingHorizontal: 12, alignItems: "center", backgroundColor: MEDIAHUB.surfaceAlt, borderColor: MEDIAHUB.border, borderWidth: 1 }, choiceSelected: { backgroundColor: MEDIAHUB.cyanSoft, borderColor: MEDIAHUB.cyan }, choiceText: { color: MEDIAHUB.text, fontSize: 11, fontWeight: "700" }, progressCard: { marginHorizontal: 20, marginTop: 14, padding: 14, borderRadius: 16, backgroundColor: MEDIAHUB.surface, borderColor: MEDIAHUB.border, borderWidth: 1, gap: 8 }, progressLabel: { color: MEDIAHUB.text, fontSize: 12, fontWeight: "700" }, progressTrack: { height: 8, borderRadius: 8, overflow: "hidden", backgroundColor: MEDIAHUB.surfaceAlt }, progressFill: { height: 8, borderRadius: 8, backgroundColor: MEDIAHUB.cyan }, notice: { marginHorizontal: 20, marginTop: 12, color: MEDIAHUB.cyan, fontSize: 12, lineHeight: 18 }, pressed: { opacity: 0.78 },
});
