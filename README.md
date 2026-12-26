# NOVA Studio

استودیوی موسیقی تحت‌وب، الهام‌گرفته از BandLab و فراتر از آن — کاملاً در مرورگر، بدون نیاز به سرور.

A browser-native music production studio inspired by BandLab, built with React + TypeScript + Vite and the native Web Audio API.

> **Note:** NOVA Studio is an independent, original project. It is *inspired by* BandLab's workflow and features, but contains no BandLab code, assets, or trademarks.

---

## ✨ امکانات / Features

### Arrangement & Timeline
- Audio editing: select a clip and click it or the ruler to position the playhead; use **Split at playhead**, or mark a range with **Set range start/end** and choose **Silence range**. Drag the clip edges to trim. Clip gain and fade durations are editable in the same toolbar; Undo restores edits. Set Snap to Off for free positioning.
- On desktop, drag the divider above the studio panels (or use the arrow keys while it is focused) to resize them. On phones, use the show/hide control.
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
- ۹ افکت Insert: **Aurora EQ, Glue Compressor, Velvet Reverb, Echo Lab, Wide Chorus, Heat Saturation, Ladder Filter, Lo-Fi Crusher, NOVA Maximizer**
- **Mastering Suite** با پریست‌های **Clean / Streaming / Club / Warm / Vocal Pop / Vocal Warm**
- **Automation** برای ولوم

### Vocal Studio (میکس و مسترینگ وکال)
- **NOVA Autotune**: اصلاح پیچ بلادرنگ (AudioWorklet) با Key/Scale، Strength، Retune (از Hard Tune تا طبیعی)، Transpose و Mix
- **Studio Reverb**: ریورب کانولوشنی استودیویی با فضاهای Plate / Hall / Room / Chamber، Decay، Pre-delay، Width (M/S) و Tone
- **Sibilance Guard (De-esser)**: دی‌اسر با سایدچین باندپس برای کنترل صدای «س/ش»
- **Vocal EQ**: اکولایزر اختصاصی وکال (Low Cut، Body، Mud، Presence، Air)
- **Vocal Compressor**: کمپرسور وکال با Parallel Blend
- **Vocal Chain Presets**: با یک کلیک از منوی «Vocal chain…» در FX Rack — **Pop Vocal، Rap / Trap، Ballad، Podcast، Hard Tune**
- زنجیره‌ی پیشنهادی: Vocal EQ → De-esser → Vocal Comp → Autotune → Studio Reverb → Delay

### Recording & Export
- NOVA Autotune includes an adjustable **Formant** control. Start around 50–75% to retain more vocal character during pitch shifts; 0% disables the additional processing. Existing projects default to 0% to preserve their sound. This is an approximate LPC-based vocal algorithm, not a guarantee of artifact-free results, especially for polyphonic audio or large pitch shifts.
- While recording, a red region grows on the selected audio track and displays a live microphone waveform. A quiet-input indicator appears when the microphone level is very low. The microphone is not routed to the speakers by this preview.
- ضبط میکروفون مستقیم روی کلیپ صوتی
- خروجی **WAV** (میکس‌داون کامل) و **Stems** (خروجی هر ترک به‌صورت جداگانه)
- ذخیره‌ی خودکار در **IndexedDB** + خروجی/ورودی فایل پروژه‌ی `.nova.json`

### UX
- رابط کاربری تیره و نئونی، کاملاً ریسپانسیو (دسکتاپ، تبلت و موبایل)
- در موبایل/تبلت: کتابخانه به‌صورت کشوی کناری (drawer) باز می‌شود، نوار ترنسپورت و تنظیمات سشن (BPM / Key / Scale / Snap) در دو ردیف جمع‌وجور قرار می‌گیرند و پنل پایین با تب‌های افقی قابل اسکرول است
- هدف‌های لمسی بزرگ‌تر (دکمه‌های ≥۳۶–۴۴px)، پشتیبانی از safe-area و `100dvh`، جلوگیری از زوم ناخواسته و اسکرول افقی صفحه
- چیدمان بهینه برای موبایل افقی (landscape) و نمایشگرهای کوچک
- Undo/Redo، میان‌برهای کیبورد (Space, Return, R, L, M, Ctrl+Z, Ctrl+Shift+Z, Ctrl+S, Delete, Esc)
- بستن کشوی کتابخانه با Esc، کلیک روی پس‌زمینه یا انتخاب آیتم
- پروژه‌ی دمو آماده در اولین اجرا

---

## 🚀 اجرا / Run

```bash
npm install
npm run dev
```

سپس آدرس نمایش‌داده‌شده (معمولاً `http://localhost:5173`) را در مرورگر باز کنید.

### Build

```bash
npm run build      # خروجی در پوشه‌ی dist/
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
