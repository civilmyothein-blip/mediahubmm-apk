# MediaHubMM Android Personal Use APK Smoke-Test Checklist

အသုံးပြုရန် APK: `MediaHubMM`

ရည်ရွယ်ချက်: Dashboard မှ build လုပ်ထားသော Android Personal Use APK ကို ဖုန်းတွင် install ပြီးနောက် အခြေခံ app launch, navigation, media permission, transcription, recap, voice-over နှင့် error handling များ အလုပ်လုပ်ကြောင်း လျင်မြန်စွာအတည်ပြုရန်။

## 0. စမ်းသပ်ရန် ပြင်ဆင်မှု

- [ ] Android ဖုန်းတွင် အနည်းဆုံး 500 MB နေရာလွတ်ရှိသည်။
- [ ] Internet connection တည်ငြိမ်သည်။ Wi-Fi သို့မဟုတ် mobile data အသုံးပြုနေသည်။
- [ ] စမ်းသပ်ရန် video ဖိုင်တိုတစ်ခု (MP4, 10–30 seconds) နှင့် audio/video ဖိုင်တစ်ခုရှိသည်။
- [ ] ဖုန်းထဲတွင် Myanmar စာရိုက်နိုင်ရန် keyboard သို့မဟုတ် copy/paste အဆင်သင့်ရှိသည်။
- [ ] APK build ရက်စွဲ၊ version နှင့် checkpoint SHA ကို မှတ်တမ်းတင်ထားသည်။

စမ်းသပ်မှတ်တမ်း:

- Device model: ____________________
- Android version: ____________________
- APK version: ____________________
- Build date: ____________________
- Checkpoint SHA: ____________________
- Tester/date: ____________________

## 1. APK Install နှင့် App Identity

- [ ] APK ကို File Manager သို့မဟုတ် Browser မှ install လုပ်နိုင်သည်။
- [ ] Unknown-app installation permission ကို လိုအပ်သလိုပေးပြီး installation အောင်မြင်သည်။
- [ ] Home screen/app drawer တွင် app name သည် `MediaHubMM` ဖြစ်သည်။
- [ ] Launcher icon နှင့် splash screen သည် MediaHubMM branding မှန်ကန်သည်။
- [ ] App ဖွင့်ရာတွင် crash မဖြစ်ဘဲ Home screen သို့ရောက်သည်။
- [ ] Android recent-apps list တွင် app name မှန်ကန်သည်။

Expected result: App သည် Play Store မလိုဘဲ တိုက်ရိုက် install/open လုပ်နိုင်ရမည်။

## 2. Home နှင့် Navigation

- [ ] Home tab ကို ဖွင့်နိုင်သည်။
- [ ] Create tab ကို ဖွင့်နိုင်သည်။
- [ ] Projects tab ကို ဖွင့်နိုင်သည်။
- [ ] Settings tab ကို ဖွင့်နိုင်သည်။
- [ ] Create ထဲမှ အောက်ပါ workflow screen များသို့ ဝင်နိုင်သည်။
  - [ ] Myanmar Recap
  - [ ] Subtitle Studio
  - [ ] Voice-over
  - [ ] Long to Short
  - [ ] Story Motion
- [ ] Android back button ဖြင့် screen တစ်ဆင့်ပြန်နိုင်သည်။
- [ ] Tab ပြောင်းပြီး ပြန်ဝင်သောအခါ app သည် crash မဖြစ်ပါ။
- [ ] Portrait layout နှင့် one-handed controls များ ပျက်မသွားပါ။

## 3. Video Picker နှင့် Permission

- [ ] Myanmar Recap screen တွင် video picker ကိုဖွင့်နိုင်သည်။
- [ ] ပထမဆုံးအသုံးပြုချိန်တွင် media/video permission dialog ပေါ်လာသည်။
- [ ] Permission Allow ပြီးနောက် ဖုန်းထဲမှ video ရွေးနိုင်သည်။
- [ ] ရွေးထားသော video name သို့မဟုတ် selected state ကို UI တွင်မြင်ရသည်။
- [ ] Permission Deny လုပ်သောအခါ app မပိတ်ဘဲ သင့်တော်သော status/error ပြသည်။
- [ ] Cancel ပြီးနောက် screen သို့ ပုံမှန်ပြန်ရောက်သည်။

## 4. Video Transcription Workflow

Test file: ____________________

- [ ] Video/audio ဖိုင်ရွေးပြီး transcription action ကိုနှိပ်နိုင်သည်။
- [ ] Loading state ပေါ်လာပြီး duplicate request မဖြစ်စေရန် control အခြေအနေပြောင်းသည်။
- [ ] Server request သည် အောင်မြင်ပြီး Myanmar transcript ပြန်ရသည်။
- [ ] Transcript preview တွင် စာသားဖတ်ရှုနိုင်သည်။
- [ ] Language သည် Burmese/Myanmar (`my`) ဖြစ်သည်။
- [ ] Transcript response မှ segments/duration metadata ပြသမှု မပျက်ပါ။
- [ ] Empty/silent media ဖိုင်ဖြင့် စမ်းသောအခါ app မပိတ်ဘဲ empty transcript သို့မဟုတ် controlled result ပြသည်။
- [ ] Network ဖြုတ်ပြီး စမ်းသောအခါ retry/error state ပေါ်လာပြီး app မပိတ်ပါ။
- [ ] Transcription ပြီးနောက် recap workflow သို့ ဆက်သွားနိုင်သည်။

Expected result: Transcript service မအောင်မြင်လျှင်လည်း error message သည် user-facing ဖြစ်ပြီး raw secret သို့မဟုတ် API key မပြပါ။

## 4A. Dialogue Dubbing Studio Workflow

- [ ] Create tab တွင် `Dialogue Dubbing` ကို primary workflow အဖြစ် မြင်ရသည်။
- [ ] Dialogue Dubbing screen ကိုဖွင့်သောအခါ recap မဟုတ်ဘဲ movie dialogue translation workflow အဖြစ် ရှင်းလင်းစွာပြသည်။
- [ ] Movie/video ကိုရွေးပြီး `Scan movie dialogue` ကိုနှိပ်နိုင်သည်။
- [ ] Scan ပြီးနောက် timestamp ပါသော dialogue lines များကို timeline အဖြစ်မြင်ရသည်။
- [ ] `Translate to Myanmar` ကိုနှိပ်ပြီး line တစ်ကြောင်းချင်း Myanmar translation ရသည်။
- [ ] Myanmar dialogue line တစ်ကြောင်းချင်းကို manual edit လုပ်နိုင်သည်။
- [ ] Edge Nilar (Free), Edge Thiha (Free), Offline (server တွင် Myanmar voice model ရှိမှ), Google/Gemini (optional key/quota လိုအပ်) တို့ကို ရွေးနိုင်သည်။
- [ ] `Generate all Myanmar dialogue voices` ပြီးနောက် line တစ်ကြောင်းချင်း audio status ပြသည်။
- [ ] Line တစ်ကြောင်းချင်း Myanmar audio preview ကိုဖွင့်နိုင်သည်။
- [ ] Subtitle options ပြင်ပြီး `Render final Myanmar video` ကိုနှိပ်နိုင်သည်။
- [ ] Final MP4 တွင် timed Myanmar dialogue audio နှင့် burned-in Myanmar subtitles ပါဝင်သည်။
- [ ] Final MP4 download URL ကို ရရှိပြီး ဖွင့်/ဒေါင်းလုဒ်လုပ်နိုင်သည်။

## 5. Myanmar Recap Workflow

- [ ] Recap brief ကို ထည့်နိုင်သည်။
- [ ] Myanmar narration field တွင် စာသားပြင်ဆင်နိုင်သည်။
- [ ] AI recap generation action ကိုနှိပ်နိုင်သည်။
- [ ] Loading/success/error status သည် ထင်ရှားသည်။
- [ ] Generated recap စာသားသည် editable ဖြစ်သည်။
- [ ] Transcription result ကို recap narration အတွက် အသုံးပြုနိုင်သည်။
- [ ] Save/create project action ရှိပါက အောင်မြင်စွာ သိမ်းနိုင်သည်။

## 6. AI Myanmar Voice-over / Dubbing Workflow

Test script:

> မင်္ဂလာပါ။ ဒီနေ့ MediaHubMM နဲ့ ရုပ်ရှင်ဇာတ်လမ်းကို အကျဉ်းချုပ်ပြောပြပါမယ်။

- [ ] Voice-over screen တွင် Myanmar script ထည့်နိုင်သည်။
- [ ] Voice selector တွင် Edge Nilar, Edge Thiha, Offline, Google/Gemini options များကို မြင်ရသည်။
- [ ] Generate voice-over ကိုနှိပ်သောအခါ loading state ပေါ်လာသည်။
- [ ] AI generation အောင်မြင်ပြီး audio result ရသည်။
- [ ] Audio playback control ဖြင့် အသံဖွင့်နိုင်သည်။
- [ ] Play/pause နှင့် ပြန်ဖွင့်ခြင်းသည် အလုပ်လုပ်သည်။
- [ ] Myanmar စာသားကို သင့်တော်သော narration အဖြစ် ဖတ်ပြသည်။
- [ ] Long script ထည့်သောအခါ app မပိတ်ဘဲ validation သို့မဟုတ် controlled error ပြသည်။
- [ ] Network/API error ဖြစ်သောအခါ retry/error status ပေါ်ပြီး API key မပြပါ။
- [ ] Dialogue Dubbing Studio မှ final render လုပ်ရာတွင်သာ timed audio mixing နှင့် subtitle burn-in ပါဝင်သည်။ Voice-over screen တစ်ခုတည်းသည် သီးခြား audio generation workflow ဖြစ်သည်။

## 7. Projects နှင့် Persistence

- [ ] Projects tab ကိုဖွင့်သောအခါ project list သို့မဟုတ် empty state မှန်ကန်သည်။
- [ ] Recap/project တစ်ခုဖန်တီးပြီး Projects tab သို့ပြန်ဝင်နိုင်သည်။
- [ ] App ကိုပိတ်ပြီး ပြန်ဖွင့်သောအခါ server-persisted project သည် ပြန်မြင်ရသည်။
- [ ] Project detail တွင် transcript/recap data ပျောက်မသွားပါ။
- [ ] Voice-over result ကို ထပ်မံဖွင့်နိုင်သည်၊ သို့မဟုတ် unavailable ဖြစ်ပါက controlled state ပြသည်။

## 8. Other Workflow Smoke Checks

- [ ] Subtitle Studio screen သည် ဖွင့်နိုင်ပြီး controls/status UI မပျက်ပါ။ (လက်ရှိ full SRT/video export ကို မယူဆရပါ။)
- [ ] Long to Short screen သည် ဖွင့်နိုင်ပြီး controls/status UI မပျက်ပါ။ (လက်ရှိ clip extraction/export မပြည့်စုံသေးပါ။)
- [ ] Story Motion screen သည် ဖွင့်နိုင်ပြီး controls/status UI မပျက်ပါ။ (လက်ရှိ scene plan သည် prototype content ဖြစ်သည်။)
- [ ] မပြီးသေးသော export action များသည် မဖြစ်နိုင်သောအရာကို success ဟု မပြပါ။
- [ ] Prototype workflow များက အမှန်တကယ် မလုပ်ဆောင်ရသေးသော export ကို success ဟု မပြပါ။

## 9. Settings နှင့် Safety

- [ ] Settings screen သည် ဖွင့်နိုင်သည်။
- [ ] App ထဲတွင် Gemini API key သို့မဟုတ် server credential မပေါ်ပါ။
- [ ] Media permission ကို Android Settings မှ ပြန်ပိတ်ပြီး app ပြန်ဖွင့်စမ်းနိုင်သည်။
- [ ] Permission ပြန်ပိတ်ထားသည့်အခါ app သည် crash မဖြစ်ဘဲ ပြန်ခွင့်တောင်းခြင်း သို့မဟုတ် error ပြခြင်း ပြုလုပ်သည်။
- [ ] App သည် Play Store သို့ redirect မလုပ်ပါ။
- [ ] App သည် မလိုအပ်သော contacts, SMS, location permission မတောင်းပါ။

## 10. Final Pass/Sign-off

- [ ] Cold launch အောင်မြင်သည်။
- [ ] Warm resume အောင်မြင်သည်။
- [ ] Video picker အောင်မြင်သည်။
- [ ] Transcription အောင်မြင်သည်။
- [ ] Dialogue scan, Myanmar translation, per-line voice preview အောင်မြင်သည်။
- [ ] Myanmar recap generation အောင်မြင်သည်။
- [ ] Myanmar voice-over generation နှင့် playback အောင်မြင်သည်။
- [ ] Project persistence အောင်မြင်သည်။
- [ ] Network failure handling အောင်မြင်သည်။
- [ ] No crash တွေ့ရှိပါ။

Final result: `PASS / PASS WITH LIMITATIONS / FAIL`

မတွေ့ရှိချက်များနှင့် screenshot/file evidence:

1. ________________________________________________________________
2. ________________________________________________________________
3. ________________________________________________________________

Tester sign-off: ____________________    Date: ____________________

## လက်ရှိသိထားသော ကန့်သတ်ချက်များ

- Dialogue Dubbing Studio တွင် source video, timed Myanmar voice tracks နှင့် burned-in Myanmar subtitles ပါသော final MP4 ကို server-side FFmpeg ဖြင့် render လုပ်နိုင်ရန် implementation ပါဝင်သည်။ Native device test မလုပ်ရသေးပါ။
- သီးခြား Subtitle Studio, Long to Short နှင့် Story Motion screens များသည် လက်ရှိ source အရ prototype/UI အဆင့်သာဖြစ်ပြီး complete export pipeline မဟုတ်ပါ။
- API-backed features များအတွက် ဖုန်းတွင် internet connection လိုအပ်သည်။
- APK သည် Personal Use အတွက်သာဖြစ်ပြီး Play Store publication မပါဝင်ပါ။
