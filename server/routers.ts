import { z } from "zod";
import { getSessionCookieName, getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { createProject, listProjects } from "./db";
import { ENV } from "./_core/env";
import { transcribeMedia, synthesizeMyanmarSpeech } from "./media";

const fallbackScript = (title: string, prompt: string) => `ဒီနေ့ ${title} ဇာတ်လမ်းကို အကျဉ်းချုပ် ပြောပြပါမယ်။ ဇာတ်လမ်းရဲ့ အစမှာ အဓိကဇာတ်ကောင်ဟာ မမျှော်လင့်ထားတဲ့ အခြေအနေတစ်ခုနဲ့ ရင်ဆိုင်ရပါတယ်။ ${prompt} ဒီအခြေအနေကနေ သူ့ရဲ့ ဆုံးဖြတ်ချက်တွေက ဇာတ်လမ်းကို တစ်ဆင့်ပြီးတစ်ဆင့် ပိုမိုစိတ်ဝင်စားဖို့ကောင်းလာစေပါတယ်။ နောက်ဆုံးမှာတော့ အမှန်တရားကို သိရှိလာပြီး ဇာတ်လမ်းရဲ့ အဓိကအဓိပ္ပါယ်ကို နားလည်သွားရပါတယ်။`;

async function generateScript(title: string, prompt: string) {
  if (!ENV.forgeApiUrl || !ENV.forgeApiKey) return fallbackScript(title, prompt);
  const response = await fetch(`${ENV.forgeApiUrl.replace(/\/+$/, "")}/v1/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${ENV.forgeApiKey}` },
    body: JSON.stringify({ messages: [{ role: "system", content: "You write natural, engaging Myanmar movie recap narration. Return only the spoken Burmese script, with no headings or markdown." }, { role: "user", content: `Title: ${title}\nDirection: ${prompt}\nWrite a concise 5-paragraph Myanmar-language movie recap narration.` }] }),
  });
  if (!response.ok) throw new Error(`AI service failed: ${response.status}`);
  const body = (await response.json()) as { choices?: Array<{ message?: { content?: string } }>; error?: { message?: string } };
  const content = body.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error(body.error?.message ?? "AI returned no script");
  return content;
}

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => { const cookieOptions = getSessionCookieOptions(ctx.req); ctx.res.clearCookie(getSessionCookieName(ctx.req), { ...cookieOptions, maxAge: -1 }); return { success: true } as const; }),
  }),
  media: router({
    projects: router({
      list: publicProcedure.query(async () => listProjects()),
      create: publicProcedure.input(z.object({ title: z.string().min(1).max(180), type: z.enum(["Recap", "Subtitle", "Voice-over", "Short", "Story"]).default("Recap"), sourceFileName: z.string().max(255).optional(), prompt: z.string().max(5000).optional(), transcript: z.string().max(50000).optional(), script: z.string().max(30000).optional(), voiceStorageKey: z.string().max(512).optional() })).mutation(async ({ input, ctx }) => createProject({ ...input, ownerId: ctx.user?.id ?? null, status: input.script ? "Ready" : "Draft" })),
    }),
    recap: router({
      generate: publicProcedure.input(z.object({ title: z.string().min(1).max(180), prompt: z.string().min(1).max(5000), sourceFileName: z.string().max(255).optional(), language: z.string().default("my-MM") })).mutation(async ({ input, ctx }) => {
        const script = await generateScript(input.title, input.prompt);
        const project = await createProject({ ownerId: ctx.user?.id ?? null, title: input.title, type: "Recap", status: "Ready", sourceFileName: input.sourceFileName, prompt: input.prompt, script });
        return { script, projectId: project?.id ?? null };
      }),
      transcribe: publicProcedure.input(z.object({ text: z.string().max(50000), title: z.string().max(180).default("Transcription draft"), sourceFileName: z.string().max(255).optional() })).mutation(async ({ input, ctx }) => {
        const project = await createProject({ ownerId: ctx.user?.id ?? null, title: input.title, type: "Recap", status: "Draft", sourceFileName: input.sourceFileName, transcript: input.text });
        return { projectId: project?.id ?? null, transcript: input.text };
      }),
    }),
    voiceover: router({
      synthesize: publicProcedure.input(z.object({ text: z.string().min(1).max(50000), style: z.string().max(200).default("warm, clear Myanmar documentary narration"), voice: z.string().max(80).default("Kore") })).mutation(async ({ input }) => synthesizeMyanmarSpeech(input.text, input.style, input.voice)),
    }),
  }),
});

export type AppRouter = typeof appRouter;
