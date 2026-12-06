import { useAudioPlayer } from "expo-audio";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { MEDIAHUB, PrimaryButton, ScreenHeader, SecondaryButton, StatusPill } from "@/components/mediahub/ui";
import { generateVoiceover, saveVoiceoverMp3, type SpeechProvider } from "@/lib/media";

const VOICES: { id: string; label: string; meta: string; provider: SpeechProvider }[] = [
  { id: "my-MM-NilarNeural", label: "Edge Nilar", meta: "မြန်မာ · clear · free", provider: "edge" },
  { id: "my-MM-ThihaNeural", label: "Edge Thiha", meta: "မြန်မာ · natural · free", provider: "edge" },
  { id: "my", label: "Offline", meta: "Server မှာ Myanmar voice ရှိမှ", provider: "offline" },
  { id: "Kore", label: "Google", meta: "Optional Gemini key လိုအပ်", provider: "gemini" },
];

export default function VoiceoverScreen() {
  const [script, setScript] = useState("ဒီဇာတ်လမ်းက မမျှော်လင့်ထားတဲ့ ရွေးချယ်မှုတစ်ခုကြောင့် ဘဝပြောင်းလဲသွားတဲ့ လူငယ်တစ်ယောက်အကြောင်း ဖြစ်ပါတယ်။ အစမှာ အရာအားလုံးက ရိုးရှင်းနေသလိုပဲ ထင်ရပေမယ့် လျှို့ဝှက်ချက်တစ်ခုကို ရှာတွေ့တဲ့အခါ ဇာတ်လမ်းက လုံးဝပြောင်းလဲသွားပါတယ်။");
  const [voice, setVoice] = useState(VOICES[0]);
  const [audioUrl, setAudioUrl] = useState<string | undefined>();
  const [audioSource, setAudioSource] = useState<{ audioUrl?: string; audioDataUrl?: string }>();
  const [savedAudioName, setSavedAudioName] = useState<string>();
  const [notice, setNotice] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const player = useAudioPlayer(audioUrl);

  async function createVoiceover() {
    if (!script.trim()) { setNotice("Narration script ထည့်ပါ။"); return; }
    setIsGenerating(true); setNotice("");
    try {
      const result = await generateVoiceover(script.trim(), "warm, clear Myanmar documentary narration", voice.id, voice.provider);
      setAudioUrl(result.audioUrl ?? result.audioDataUrl);
      setAudioSource({ audioUrl: result.audioUrl, audioDataUrl: result.audioDataUrl });
      setSavedAudioName(undefined);
      setNotice("AI Myanmar voice-over ရပါပြီ။ Play ကိုနှိပ်ပြီး နားထောင်နိုင်ပါတယ်။");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Voice-over မအောင်မြင်ပါ။");
    } finally { setIsGenerating(false); }
  }

  function playVoiceover() {
    if (audioUrl) player.play();
  }

  async function saveMp3() {
    if (!audioSource) return;
    try {
      const name = `mediahubmm-voiceover-${Date.now()}.mp3`;
      await saveVoiceoverMp3(audioSource, name);
      setSavedAudioName(name);
      setNotice(`MP3 သိမ်းပြီးပါပြီ: ${name}`);
    } catch (error) { setNotice(error instanceof Error ? error.message : "MP3 သိမ်းမရပါ။"); }
  }

  return (
    <ScreenContainer edges={["top", "left", "right"]}>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <ScreenHeader title="Voice-over" subtitle="မြန်မာ AI narration နဲ့ dubbing ပြင်ဆင်ပါ" right={<StatusPill label="AI TTS" tone="amber" />} />
        <View style={styles.hero}><View style={styles.wave}>{[26, 44, 33, 58, 38, 48, 24, 51, 30, 42, 20].map((height, index) => <View key={index} style={[styles.bar, { height }]} />)}</View><Text style={styles.heroTitle}>Myanmar narration track</Text><Text style={styles.heroCopy}>Script ကို AI voice နဲ့ MP3 အဖြစ်ပြောင်းပြီး playback နှင့် save လုပ်နိုင်ပါတယ်။</Text></View>
        <View style={styles.card}><Text style={styles.label}>NARRATION SCRIPT</Text><TextInput value={script} onChangeText={setScript} multiline placeholder="မြန်မာ narration script ထည့်ပါ..." placeholderTextColor={MEDIAHUB.muted} style={styles.input} /><Text style={styles.label}>VOICE PROFILE</Text><View style={styles.voiceList}>{VOICES.map((item) => <Pressable key={item.id} onPress={() => setVoice(item)} style={[styles.voiceRow, voice.id === item.id && styles.voiceSelected]}><View style={[styles.avatar, voice.id === item.id && styles.avatarSelected]}><Text style={[styles.avatarText, voice.id === item.id && { color: MEDIAHUB.text }]}>{item.label.slice(0, 1)}</Text></View><View style={{ flex: 1 }}><Text style={styles.voiceName}>{item.label}</Text><Text style={styles.voiceMeta}>{item.meta}</Text></View>{voice.id === item.id ? <StatusPill label="SELECTED" tone="cyan" /> : null}</Pressable>)}</View><PrimaryButton label={isGenerating ? "Generating Myanmar voice..." : "Generate AI voice-over"} icon="record-voice-over" onPress={createVoiceover} disabled={isGenerating} />{isGenerating ? <ActivityIndicator color={MEDIAHUB.cyan} /> : null}{notice ? <Text style={styles.notice}>{notice}</Text> : null}{audioUrl ? <SecondaryButton label="Play generated voice-over" icon="play-arrow" onPress={playVoiceover} /> : null}</View>
        {audioUrl ? <View style={styles.card}><SecondaryButton label="Play generated voice-over" icon="play-arrow" onPress={playVoiceover} /><SecondaryButton label={savedAudioName ? "Saved MP3 ✓" : "Save voice-over as MP3"} icon="download" onPress={() => void saveMp3()} /></View> : null}
        <View style={styles.card}><Text style={styles.label}>DUBBING STATUS</Text><Text style={styles.cardTitle}>Smart Sync အတွက် အဆင်သင့်</Text><Text style={styles.cardText}>လက်ရှိ version မှာ transcript နဲ့ AI voice track ကို MP3 အဖြစ် ထုတ်ပေးနိုင်ပါပြီ။ Dialogue dubbing screen မှာ timing အတိုင်း MP3 track တွေကို movie render ထဲ ပေါင်းစပ်နိုင်ပါတယ်။</Text></View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 40 },
  hero: { marginHorizontal: 20, borderRadius: 22, backgroundColor: "#172B2D", borderColor: "#245255", borderWidth: 1, padding: 18 },
  wave: { height: 70, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, marginBottom: 18 },
  bar: { width: 5, borderRadius: 5, backgroundColor: MEDIAHUB.cyan, opacity: 0.8 },
  heroTitle: { color: MEDIAHUB.text, fontSize: 19, fontWeight: "800" },
  heroCopy: { color: "#A8D5D3", fontSize: 13, lineHeight: 19, marginTop: 6 },
  card: { marginHorizontal: 20, marginTop: 14, borderRadius: 22, padding: 18, backgroundColor: MEDIAHUB.surface, borderColor: MEDIAHUB.border, borderWidth: 1, gap: 13 },
  label: { color: MEDIAHUB.amber, fontSize: 10, fontWeight: "800", letterSpacing: 1.1 },
  input: { minHeight: 150, color: MEDIAHUB.text, backgroundColor: MEDIAHUB.surfaceAlt, borderColor: MEDIAHUB.border, borderWidth: 1, borderRadius: 14, padding: 13, fontSize: 14, lineHeight: 23, textAlignVertical: "top" },
  voiceList: { gap: 8 },
  voiceRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 10, borderRadius: 15, backgroundColor: MEDIAHUB.surfaceAlt, borderColor: MEDIAHUB.border, borderWidth: 1 },
  voiceSelected: { borderColor: MEDIAHUB.cyan, backgroundColor: MEDIAHUB.cyanSoft },
  avatar: { width: 40, height: 40, borderRadius: 13, backgroundColor: "#3F2C1F", alignItems: "center", justifyContent: "center" },
  avatarSelected: { backgroundColor: MEDIAHUB.cyan },
  avatarText: { color: MEDIAHUB.amber, fontSize: 18, fontWeight: "800" },
  voiceName: { color: MEDIAHUB.text, fontSize: 13, fontWeight: "700" },
  voiceMeta: { color: MEDIAHUB.muted, fontSize: 11, marginTop: 4 },
  cardTitle: { color: MEDIAHUB.text, fontSize: 17, fontWeight: "800" },
  cardText: { color: MEDIAHUB.muted, fontSize: 13, lineHeight: 19 },
  notice: { color: MEDIAHUB.cyan, fontSize: 12, lineHeight: 18 },
});
