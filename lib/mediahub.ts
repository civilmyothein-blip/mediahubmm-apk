export type ProjectStatus = "Ready" | "Processing" | "Draft" | "Exported";

export type MediaProject = {
  id: number;
  title: string;
  type: "Recap" | "Subtitle" | "Voice-over" | "Short" | "Story";
  status: ProjectStatus;
  createdAt: string;
  duration?: string;
};

export const SAMPLE_PROJECTS: MediaProject[] = [
  { id: 1, title: "The Last Harbor — Recap", type: "Recap", status: "Ready", createdAt: "Today, 10:42 AM", duration: "08:12" },
  { id: 2, title: "Hidden Door — Myanmar Subtitle", type: "Subtitle", status: "Exported", createdAt: "Yesterday, 6:18 PM", duration: "03:46" },
  { id: 3, title: "A Letter From Rain", type: "Story", status: "Draft", createdAt: "Nov 29, 8:30 PM", duration: "01:20" },
];

export const FEATURE_CARDS = [
  { key: "dialogue", icon: "translate" as const, title: "Dialogue Dubbing", description: "Movie dialogue ကို မြန်မာလို ပြန်ပြောမယ်", accent: "red" as const, route: "/dialogue-dubbing" },
  { key: "recap", icon: "movie" as const, title: "Myanmar Recap", description: "Video ကို မြန်မာဇာတ်လမ်းအဖြစ် ပြောင်းမယ်", accent: "red" as const, route: "/recap" },
  { key: "subtitle", icon: "subtitles" as const, title: "Subtitle Studio", description: "စာတန်းထိုး၊ style နဲ့ SRT export", accent: "cyan" as const, route: "/subtitles" },
  { key: "voice", icon: "record-voice-over" as const, title: "Voice-over", description: "မြန်မာ narration နဲ့ dubbing ပြင်ဆင်မယ်", accent: "amber" as const, route: "/voiceover" },
  { key: "shorts", icon: "content-cut" as const, title: "Long to Short", description: "ရှည်တဲ့ video ကို short clip အဖြစ် ခွဲမယ်", accent: "red" as const, route: "/shorts" },
  { key: "story", icon: "auto-awesome" as const, title: "Story Motion", description: "Script နဲ့ scene card တွေ ဖန်တီးမယ်", accent: "cyan" as const, route: "/story-motion" },
];
