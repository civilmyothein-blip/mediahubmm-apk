import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { MEDIAHUB, PrimaryButton, ScreenHeader, SecondaryButton, StatusPill } from "@/components/mediahub/ui";
import { trpc } from "@/lib/trpc";
import { transcribeSelectedMedia } from "@/lib/media";

export default function RecapScreen() {
  const router = useRouter();
  const [video, setVideo] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [title, setTitle] = useState("My first Myanmar recap");
  const [prompt, setPrompt] = useState("ဇာတ်လမ်းရဲ့ အဓိကအချက်တွေကို စိတ်ဝင်စားဖွယ် မြန်မာလို ရှင်းပြပါ။");
  const [script, setScript] = useState("");
  const [transcript, setTranscript] = useState("");
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [notice, setNotice] = useState("");
  const createRecap = trpc.media.recap.generate.useMutation({ onSuccess: (data) => { setScript(data.script); setNotice("Recap script ရပါပြီ။ စာသားကို ပြန်ပြင်ပြီး subtitle သို့မဟုတ် voice-over ဆက်လုပ်နိုင်ပါတယ်။"); }, onError: () => setNotice("AI service မချိတ်နိုင်သေးပါ။ Offline draft အဖြစ် စာသားကို ဆက်ပြင်နိုင်ပါတယ်။") });

  async function pickVideo() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) { setNotice("Video ရွေးရန် media permission လိုအပ်ပါတယ်။"); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Videos, videoMaxDuration: 60 * 60, quality: 1 });
    if (!result.canceled) { setVideo(result.assets[0]); setNotice("Video ရွေးပြီးပါပြီ။"); }
  }

  async function transcribe() {
    if (!video) { setNotice("အရင်ဆုံး video တစ်ခုရွေးပါ။"); return; }
    setIsTranscribing(true); setNotice("");
    try {
      const result = await transcribeSelectedMedia(video);
      setTranscript(result.text);
      setPrompt(`ဒီ transcript ကို အခြေခံပြီး စိတ်ဝင်စားဖွယ် မြန်မာ movie recap ရေးပါ။\n\n${result.text}`);
      setNotice("Video transcription ပြီးပါပြီ။ အောက်က recap generate ကို ဆက်နှိပ်ပါ။");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Transcription မအောင်မြင်ပါ။");
    } finally { setIsTranscribing(false); }
  }

  function generate() {
    setNotice("");
    createRecap.mutate({ title, prompt, sourceFileName: video?.fileName ?? "local-video.mp4", language: "my-MM" });
  }

  return (
    <ScreenContainer edges={["top", "left", "right"]}>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <ScreenHeader title="Myanmar Recap" subtitle="Video ကို မြန်မာဇာတ်လမ်းအဖြစ် ပြောင်းပါ" right={<StatusPill label="STEP 01" tone="red" />} />
        <View style={styles.stepCard}>
          <Text style={styles.stepLabel}>01  /  SELECT SOURCE</Text>
          <Text style={styles.stepTitle}>သင့် video ကို ရွေးပါ</Text>
          <Text style={styles.stepCopy}>ဖုန်းထဲက video တစ်ခုကို ရွေးပြီး recap script ထုတ်ပါ။</Text>
          <Pressable onPress={pickVideo} style={({ pressed }) => [styles.uploadBox, pressed && styles.pressed]}>
            <View style={styles.uploadIcon}><Text style={styles.uploadIconText}>+</Text></View>
            <View style={{ flex: 1 }}><Text style={styles.uploadTitle}>{video ? video.fileName ?? "Selected video" : "Choose a video"}</Text><Text style={styles.uploadMeta}>{video ? `${Math.round((video.duration ?? 0) / 1000)} sec · Ready to analyze` : "MP4, MOV up to 60 minutes"}</Text></View>
            <Text style={styles.uploadAction}>Browse</Text>
          </Pressable>
          <SecondaryButton label={isTranscribing ? "Transcribing video..." : "Transcribe Myanmar audio"} icon="mic" onPress={transcribe} />
          {isTranscribing ? <ActivityIndicator color={MEDIAHUB.cyan} /> : null}
          {transcript ? <View style={styles.transcriptPreview}><Text style={styles.transcriptLabel}>TRANSCRIPT READY</Text><Text style={styles.transcriptText} numberOfLines={4}>{transcript}</Text></View> : null}
        </View>
        <View style={styles.formCard}>
          <Text style={styles.stepLabel}>02  /  RECAP BRIEF</Text>
          <Text style={styles.fieldLabel}>Project title</Text>
          <TextInput value={title} onChangeText={setTitle} placeholder="Project title" placeholderTextColor={MEDIAHUB.muted} style={styles.input} />
          <Text style={styles.fieldLabel}>Direction for AI</Text>
          <TextInput value={prompt} onChangeText={setPrompt} multiline placeholder="What should the recap focus on?" placeholderTextColor={MEDIAHUB.muted} style={[styles.input, styles.multiline]} />
          <PrimaryButton label={createRecap.isPending ? "Generating script..." : "Generate Myanmar recap"} icon="auto-awesome" onPress={generate} disabled={createRecap.isPending} />
          {createRecap.isPending ? <ActivityIndicator color={MEDIAHUB.cyan} style={{ marginTop: 14 }} /> : null}
          {notice ? <Text style={styles.notice}>{notice}</Text> : null}
        </View>
        <View style={styles.editorCard}>
          <View style={styles.editorTop}><View><Text style={styles.stepLabel}>03  /  EDIT SCRIPT</Text><Text style={styles.editorTitle}>Myanmar narration</Text></View><StatusPill label={script ? "EDITABLE" : "EMPTY"} tone={script ? "cyan" : "muted"} /></View>
          <TextInput value={script} onChangeText={setScript} multiline placeholder="Generate လုပ်ပြီးရင် မြန်မာ recap script ဒီနေရာမှာ ပေါ်လာမယ်..." placeholderTextColor={MEDIAHUB.muted} style={[styles.scriptInput, !script && styles.emptyScript]} />
          <View style={styles.bottomActions}><SecondaryButton label="Subtitle ဆက်လုပ်မယ်" icon="subtitles" onPress={() => router.push("/subtitles")} /><SecondaryButton label="Voice-over ဆက်လုပ်မယ်" icon="record-voice-over" onPress={() => router.push("/voiceover")} /></View>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 40 },
  stepCard: { marginHorizontal: 20, borderRadius: 22, backgroundColor: MEDIAHUB.surface, borderColor: MEDIAHUB.border, borderWidth: 1, padding: 18 },
  stepLabel: { color: MEDIAHUB.red, fontSize: 10, fontWeight: "800", letterSpacing: 1.1 },
  stepTitle: { color: MEDIAHUB.text, fontSize: 21, fontWeight: "800", marginTop: 18 },
  stepCopy: { color: MEDIAHUB.muted, fontSize: 13, lineHeight: 19, marginTop: 6 },
  uploadBox: { marginTop: 18, flexDirection: "row", alignItems: "center", gap: 11, padding: 12, borderRadius: 16, borderColor: "#4E2A32", borderWidth: 1, backgroundColor: MEDIAHUB.redSoft },
  uploadIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: MEDIAHUB.red, alignItems: "center", justifyContent: "center" },
  uploadIconText: { color: MEDIAHUB.text, fontSize: 28, lineHeight: 29, fontWeight: "300" },
  uploadTitle: { color: MEDIAHUB.text, fontSize: 13, fontWeight: "700" },
  uploadMeta: { color: "#C98B91", fontSize: 11, marginTop: 4 },
  uploadAction: { color: "#FFB1B4", fontSize: 12, fontWeight: "800" },
  formCard: { marginHorizontal: 20, marginTop: 14, borderRadius: 22, backgroundColor: MEDIAHUB.surface, borderColor: MEDIAHUB.border, borderWidth: 1, padding: 18, gap: 10 },
  fieldLabel: { color: MEDIAHUB.muted, fontSize: 11, fontWeight: "700", marginTop: 4 },
  input: { color: MEDIAHUB.text, backgroundColor: MEDIAHUB.surfaceAlt, borderColor: MEDIAHUB.border, borderWidth: 1, borderRadius: 13, paddingHorizontal: 13, paddingVertical: 12, fontSize: 13 },
  multiline: { minHeight: 78, textAlignVertical: "top" },
  notice: { color: MEDIAHUB.cyan, fontSize: 12, lineHeight: 18, marginTop: 2 },
  transcriptPreview: { backgroundColor: MEDIAHUB.cyanSoft, borderColor: "#245255", borderWidth: 1, borderRadius: 14, padding: 12, gap: 6 },
  transcriptLabel: { color: MEDIAHUB.cyan, fontSize: 10, fontWeight: "800", letterSpacing: 1 },
  transcriptText: { color: "#A8D5D3", fontSize: 12, lineHeight: 19 },
  editorCard: { marginHorizontal: 20, marginTop: 14, borderRadius: 22, backgroundColor: MEDIAHUB.surface, borderColor: MEDIAHUB.border, borderWidth: 1, padding: 18 },
  editorTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  editorTitle: { color: MEDIAHUB.text, fontSize: 17, fontWeight: "800", marginTop: 10 },
  scriptInput: { marginTop: 16, minHeight: 180, color: MEDIAHUB.text, backgroundColor: MEDIAHUB.surfaceAlt, borderColor: MEDIAHUB.border, borderWidth: 1, borderRadius: 14, padding: 13, fontSize: 14, lineHeight: 24, textAlignVertical: "top" },
  emptyScript: { color: MEDIAHUB.muted },
  bottomActions: { gap: 10, marginTop: 12 },
  pressed: { opacity: 0.78 },
});
