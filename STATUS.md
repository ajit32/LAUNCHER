# Creator Launcher — Working Status & Voice Cloning Notes

Last updated: **2026-12-27**  
Owner: **Ajit Singh — English for Banking & SSC**  
Local Launcher Folder: `C:\CreatorLauncher`  
Desktop Shortcut: `C:\Users\Hp\OneDrive\Desktop\Creator Launcher.lnk`  
GitHub Repository (Public): https://github.com/ajit32/LAUNCHER  

---

## 1. Completed & Verified
- **Local Launcher (`C:\CreatorLauncher`)**
  - 25 tools pre-loaded, 4 one-click workflow combos, Start Menu auto-scanner, Desktop shortcut active.
  - Built-in **Exam Reels Studio (90% Auto)** generating `script.md`, `slides_outline.txt`, `subtitles.srt`, `voice_text.txt`, `antigravity_prompt.txt`, and `media_manifest.json` for Banking, SSC, English Grammar & Comprehension.
  - **Realistic educator style** enabled by default (clean typography, teacher photos/clips, minimal natural motion).
  - **Voice Pitch & Speed sliders** added inside **Accounts, Voice & Specs** (controls free browser preview pitch/rate + Windows offline TTS `.wav` speaking rate).
- **Cloud Automation (GitHub Actions)**
  - 12 files uploaded to **`ajit32/LAUNCHER`** (personal emails & Canva Brand Kit ID redacted from the public copy; local `C:\CreatorLauncher` untouched).
  - Push CI run (`51989913311`): **success**
  - Manual test run (`51991401962`): **success** — artifact **`daily-exam-reel-pack`** (`4,637 bytes`) verified downloadable.
  - Daily schedule: **07:00 AM IST** (`cron: "30 1 * * *"`) generating scripts/SRT/prompts in the cloud even while the laptop is off.
- **Connected Antigravity Accounts**
  - Canva (Brand Kit `YOUR_CANVA_BRAND_KIT_ID`)
  - invideo AI (`primary-account@example.com` — Free, 0 credits left)
  - Figma (`primary-account@example.com` — Starter, View seat)
  - Google Drive, Google Docs, Google Slides (`primary-account@example.com`)
  - Gmail (`primary-account@example.com` default, `secondary-account@example.com`)
  - GitHub (`ajit32`)
  - Linear (Ajit singh Rai, `Asia/Kolkata`)
  - Notion (`Ajit singh Rai’s Space`, `primary-account@example.com`)

---

## 2. ElevenLabs Subscription Check (From Screenshot)
- **Tab:** `Subscription → ElevenAPI`
- **Current Plan:** **Free plan**
- **Credits:** **0 / 10,000 credits used** (full 10,000 free monthly credits available!)
- **Models Shown:** `v4` (New — fastest & most emotive/human-like), `v4 Turbo` (New — real-time & agents), `v3` (expressive/dramatic).
- **Important Limit:** **Custom Voice Cloning is NOT included on the Free plan.** The billing banner offers **Starter for $1 for the first month** to unlock higher concurrency, higher audio quality, and **voice cloning**.

---

## 3. Alternative Pitches / Options for Your Voice
1. **Pitch A — ElevenLabs Free Right Now ($0):** Use your **10,000 free credits** with a natural stock voice (`eleven_multilingual_v2` for Hinglish, or `v3` / `v4` models shown in your account) — paste your API key + chosen Voice ID into **Creator Launcher → Accounts, Voice & Specs** (saved privately in `.secrets/elevenlabs.json`).
2. **Pitch B — Clone Your Own Voice via ElevenLabs Starter ($1 First Month):** Activate the **$1 Starter promo** shown in your screenshot, upload clean voice samples from `C:\CreatorLauncher\Media_Inbox\voice_samples\`, copy your cloned **Voice ID**, and paste it locally into the launcher.
3. **Pitch C — Alternative Free/Custom Voice Path (Zero Subscription):** Record your short 60-second **real voice** directly over your slides/reels (most authentic for students!) OR pair your voice sample with **Gemini API speech / voice replication** workflows when you enable a Gemini API key later.

---

## 4. Pending Checklist (Your Turn / Optional)
- [ ] **Upload your media & PDFs** into `C:\CreatorLauncher\Media_Inbox\` (`photos\`, `videos\`, `reference_reels\`, `voice_samples\`, `pdfs\` for English Grammar & Comprehension).
- [ ] **Decide on ElevenLabs voice path:** Free stock voice (`10,000` credits) vs. Starter `$1` first-month promo for cloning your own voice.
- [ ] **Save ElevenLabs API key & Voice ID locally** in **Creator Launcher → Accounts, Voice & Specs** (stored only in `.secrets\elevenlabs.json`, gitignored — never paste keys in chat).
- [ ] **Optional Antigravity reconnects:** Sign in to **Google Calendar** and **Google Sheets** in the Plugins Manager if you want them connected.
- [ ] **Optional Notion Content Hub:** Say *"Create my Banking & SSC Reel Calendar in Notion"* anytime.
- [ ] **Optional Cloud Sync:** Keep GitHub (`ajit32/LAUNCHER`) updated when you add new templates or launcher tweaks (never commit `.secrets/`, `Media_Inbox/`, or `Reels_Output/`).
