# NOVA Studio

استودیوی موسیقی تحت‌وب، الهام‌گرفته از BandLab و فراتر از آن — کاملاً در مرورگر، بدون نیاز به سرور.

A browser-native music production studio inspired by BandLab, built with React + TypeScript + Vite and the native Web Audio API.

> **Note:** NOVA Studio is an independent, original project. It is *inspired by* BandLab's workflow and features, but contains no BandLab code, assets, or trademarks.

---

## ✨ امکانات / Features

### Arrangement & Timeline
- BandLab-style flush track stack: rows sit directly on top of each other so lanes line up for mixing. The chevron button in the **TIMELINE** corner collapses or expands the volume slider, M/S, record-arm and tool buttons for every track at once (remembered between sessions); collapsed rows are compact 34 px lanes.
- **Duplicate** is available for every track and clip from its right-click / long-press menu.
- Audio editing: select a clip and click it or the ruler to position the playhead; use **Split at playhead**, or mark a range with **Set range start/end** and choose **Silence range**. Drag the clip edges to trim. Clip gain and fade durations are editable in the same toolbar; Undo restores edits. Set Snap to Off for free positioning.
- On desktop, resize the panels using the divider or expand one with the arrow icon. On phones, switch between Tracks, Mixer, FX, Master and Tools using the bottom bar.
- Drag the white handles on an audio clip to adjust its fades. Right-click or long-press an audio track or clip, or use its action menu, to apply a gentle noise gate to that track. This reduces low-level background noise; it is not AI source separation. Undo restores the original audio.
- The most recently opened saved project is restored at startup. Changes are saved locally in the browser; use Save before closing to ensure the latest edits have finished saving.
- ترک‌های چندگانه (Audio / MIDI / Drum) با جابه‌جایی، تغییر اندازه، کپی و حذف کلیپ‌ها
- ناحیه‌ی Loop، خط Playhead، زوم تایم‌لاین و Snap
- Waveform برای کلیپ‌های صوتی و پیش‌نمایش نُت برای کلیپ‌های MIDI

### Instruments & Beat Lab
- ۷ ساز سینتی‌سایزر: **Neon Keys, Warm Pad, Acid Bass, Glass Pluck, Analog Lead, Velvet Strings, Sub Pulse**
- **Beat Lab**: سکوئنسر ۸ کاناله‌ی درام با کیت درام سینتِز شده
- **Piano Roll**: ویرایش کامل نُت‌ها (افزودن، جابه‌جایی، تغییر طول، حذف) + Quantize

### Loop Library
- کتابخانه‌ی لوپ رویه‌ای (Procedural) با ۱۴ لوپ در ۵ پک: **Neon Nights, Velvet Room, Lo-Fi Diaries, Club Ready, Cinematic**
- پیش‌شنود، جست‌وجو و افزودن مستقیم به تایم‌لاین

### Mixer & Effects
- میکسر با فیدر، پن، متر سطح، Mute/Solo و Auto-Mix
- بیش از ۴۰ افکت Insert دسته‌بندی‌شده بر پایهٔ نام‌گذاری BandLab: **Dynamics** (BL1176، Digi Comp، FBK Compressor، GTR Squeeze، TecLab BA-2A، Multi-Band Comp، Noise Gate، DeEsser، Shaper)، **EQ & Tone** (EQ3-M، Graphic EQ، Multi Filter، Visual EQ)، **Space & Time** (Space Maker، Studio Reverb، Vocal Verb، Shimmer، D-Delay، Ping Pong Delay، Filter Echo)، **Color** (BL Driver، Delta Driver، Valve Screamer، Distortion Plus، Buzzface، Fuzz Screamer، House of Metal، Mousepro، Puff Pie، Tape Simulator، Bit Bandit)، **Modulation** (Chorus Ensemble، Flanger، Phaser، VibeToo، Tremolo، Auto-Pan، Ottawa، Gater، Dimension B) و **Master** (Clean Limiter)
- Stereo engines: **Ping Pong Delay** is a true stereo ping-pong delay (echoes alternate L → R with cross-feedback), **Chorus Ensemble** runs quadrature LFOs on independent left/right delay lines, and **Bit Bandit** combines AudioWorklet sample-rate reduction with bit-depth quantization (plus tone and mix). Loop playback queues iterations ahead so background-tab timer throttling cannot leave gaps, and tracks added during playback start sounding immediately.
- Run `npm test` for the logic test suite (automation curves, plugin definitions, grid snapping).
- **Mastering Suite** با پریست‌های **Clean / Streaming / Club / Warm / Vocal Pop / Vocal Warm / Tape Glow / Loud & Clean**
- دکمه‌های **Before / After** و **Mono** فقط برای شنیدن‌اند. خروجی WAV همیشه استریو، با زنجیرهٔ مستر و فیدر خروجی رندر می‌شود.
- در **Master → Mix check → Analyze** بلندی یکپارچهٔ تخمینی (LUFS-I) و بیشینهٔ نمونه‌ها (dBFS) را ببینید. اندازه‌گیری با نرخ ۴۸ کیلوهرتز برای پروژه‌های تا ۵ دقیقه انجام می‌شود؛ True Peak نیست.
- **Apply** فقط بهرهٔ خروجی را با در نظر گرفتن سقف ‎−۱ dBFS و محدودهٔ فیدر تغییر می‌دهد و ممکن است به عدد هدف نرسد. پس از تغییر دوباره Analyze بزنید.
- **Clean Limiter** سقف پیک نمونه را بعد از Makeup کنترل می‌کند. در مرورگرهای دارای AudioWorklet از کنترل یکپارچهٔ دو کانال با نگاه به بلوک بعدی استفاده می‌شود. تغییر فیدر خروجی یا افزودن افکت بعد از Clean Limiter می‌تواند سطح را مجدداً بالا ببرد.
- **Automation** برای ولوم

### Vocal Studio (میکس و مسترینگ وکال)
- **AutoPitch**: اصلاح پیچ بلادرنگ (AudioWorklet) با Key/Scale، Strength، Retune (از Hard Tune تا طبیعی)، Transpose و Mix
- **Studio Reverb**: ریورب کانولوشنی استودیویی با فضاهای Plate / Hall / Room / Chamber، Decay، Pre-delay، Width (M/S) و Tone
- **DeEsser (DSER)**: دی‌اسر با سایدچین باندپس برای کنترل صدای «س/ش»
- **Visual EQ**: اکولایزر اختصاصی وکال (Low Cut، Body، Mud، Presence، Air)
- **TecLab BA-2A**: کمپرسور وکال با Parallel Blend
- **Vocal Verb / Shimmer / Harmonizer / Voice Cleaner**: ریورب مخصوص وکال، ریورب شیمر با بازیابی اکتاو بالا (AudioWorklet pitch-shift)، هارمونی کروماتیک و پاک‌سازی یک‌دکمه‌ای (کات رامبل، دی‌هَرش، کنترل هیس)
- **Vocal Chain Presets**: با یک کلیک از منوی «Vocal chain…» در FX Rack — **Studio Vocals، Crispy Lead Vocals، R&B Vocals، Distorted Rock Vocal، Punchy Rap، Voice Cleaner، Hard Tune، Harmony Stack، Broadcast Voice، Ambient Pop**
- زنجیره‌ی پیشنهادی: Visual EQ → DeEsser → TecLab BA-2A → AutoPitch → Studio Reverb → Ping Pong Delay

### Recording & Export
- AutoPitch includes an adjustable **Formant** control. Start around 50–75% to retain more vocal character during pitch shifts; 0% disables the additional processing. Existing projects default to 0% to preserve their sound. This is an approximate LPC-based vocal algorithm, not a guarantee of artifact-free results, especially for polyphonic audio or large pitch shifts.
- While recording, a red region grows on the selected audio track and displays a live microphone waveform. A quiet-input indicator appears when the microphone level is very low. The microphone is not routed to the speakers by this preview.
- ضبط میکروفون مستقیم روی کلیپ صوتی
- خروجی **WAV** و **Stems** با نرخ ۴۴٫۱ یا ۴۸ کیلوهرتز و عمق ۱۶ یا ۲۴ بیت. مرورگر ممکن است برای دانلود هم‌زمان چند فایل اجازه بخواهد.
- ذخیره‌ی خودکار در **IndexedDB** + خروجی/ورودی فایل پروژه‌ی `.nova.json`

### UX
- رابط کاربری تیره و نئونی، کاملاً ریسپانسیو (دسکتاپ، تبلت و موبایل)
- در موبایل، نوار پخش و جابه‌جایی در زمان پایین صفحه قرار دارد. در **Mixer** برای تنظیم دقیق روی نام ترک بزنید. برای ویرایش نت‌ها از **Tracks → Edit notes** یا **Tools** استفاده کنید.
- هدف‌های لمسی بزرگ‌تر (دکمه‌های ≥۳۶–۴۴px)، پشتیبانی از safe-area و `100dvh`، جلوگیری از زوم ناخواسته و اسکرول افقی صفحه
- چیدمان بهینه برای موبایل افقی (landscape) و نمایشگرهای کوچک
- Undo/Redo، میان‌برهای کیبورد (Space, Return, R, L, M, Ctrl+Z, Ctrl+Shift+Z, Ctrl+S, Delete, Esc)
- بستن کشوی کتابخانه با Esc، کلیک روی پس‌زمینه یا انتخاب آیتم
- در میکسر خالی، از **Import** برای افزودن فایل صوتی یا **Demo** برای اجرای پروژهٔ نمونه استفاده کنید.

---

## 🚀 اجرا / Run

برای امتحان سریع روی کامپیوتر، پس از استخراج ZIP فایل `NOVA-Studio.html` را با Chrome یا Edge باز کنید. فایل `dist/index.html` را مستقیم باز نکنید؛ برای استفاده روی گوشی، محتوای پوشهٔ `dist` را روی میزبانی استاتیک HTTPS قرار دهید و آدرس آن را روی گوشی باز کنید. دسترسی میکروفون، ذخیره‌سازی محلی و AudioWorklet به پشتیبانی و مجوزهای مرورگر وابسته‌اند. پروژهٔ مهم را با **Export project** به شکل فایل مستقل ذخیره کنید.

### توسعه از روی سورس

```bash
npm ci
npm run dev
```

سپس آدرس نمایش‌داده‌شده (معمولاً `http://localhost:5173`) را در مرورگر باز کنید.

### Build

```bash
npm run build      # خروجی در پوشه‌ی dist/
node portable.mjs  # تولید نسخهٔ تک‌فایلی پس از بیلد
npm run preview    # پیش‌نمایش بیلد نهایی
npm run typecheck  # بررسی تایپ‌ها
```

---

## 🌐 استقرار روی GitHub Pages

پروژه از قبل برای GitHub Pages آماده است:
- `vite.config.ts` مقدار `base: './'` دارد تا در زیرمسیرِ مخزن هم درست کار کند.
- `public/404.html` مسیرهای SPA را مدیریت می‌کند.
- ورک‌فلو در `.github/workflows/deploy.yml` قرار دارد.

### مراحل

1. پوشه‌ی `nova-studio` را به‌عنوان یک مخزن جدید روی GitHub قرار دهید (شاخه‌ی اصلی `main`).
2. در تنظیمات مخزن: **Settings → Pages → Build and deployment → Source** را روی **GitHub Actions** بگذارید.
3. هر بار که روی `main` پوش می‌کنید، ورک‌فلو به‌صورت خودکار بیلد و دیپلوی می‌کند.

> اگر می‌خواهید کل پوشه‌ی تم را به‌عنوان یک مخزن واحد دیپلوی کنید، در `deploy.yml` به هر دو job یک `defaults.run.working-directory: nova-studio` اضافه کنید و مسیر artifact را `./nova-studio/dist` بگذارید.

---

## 🧱 تکنولوژی / Tech Stack

- **React 19** + **TypeScript** + **Vite 6**
- **Zustand** برای مدیریت state
- **Web Audio API** (پخش زنده، افکت‌ها، سینتی‌سایزر، رندر آفلاین، WAV)
- **IndexedDB** برای ذخیره‌ی پروژه‌ها
- **lucide-react** برای آیکون‌ها

---

## 📁 ساختار پروژه

```
nova-studio/
├─ src/
│  ├─ audio/        # موتور صدا، افکت‌ها، سینت، لوپ‌ها، رندر، WAV، ذخیره‌سازی
│  ├─ components/   # Arrangement, Mixer, FxRack, Mastering, PianoRoll, BeatLab, ...
│  ├─ store/        # Zustand store + تاریخچه‌ی Undo/Redo
│  ├─ App.tsx
│  └─ styles.css
├─ public/          # 404.html, favicon.svg, .nojekyll
└─ .github/workflows/deploy.yml
```

---

## 📄 لایسنس / License

این پروژه یک نمونه‌ی مستقل و آموزشی است و هیچ کد یا دارایی‌ای از BandLab ندارد.
