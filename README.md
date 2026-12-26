# Antigravity Creator Launcher

A lightweight, **zero-dependency Windows control hub** built for **Banking & SSC / Competitive Exam Reels**, video editing, local app launching, media uploads, and voiceover automation.

## Quick Start
1. Double-click **`Start-Launcher.bat`** (uses your installed Node.js and opens the dashboard as a standalone app window in Microsoft Edge, or your default browser).
2. *(Optional)* Run **`Create-Desktop-Shortcut.ps1`** in PowerShell to add a **Creator Launcher** shortcut to your Desktop.

## What's Inside
- **App Hub (`catalog.json`)**: Pre-loaded with your connected Antigravity tools (Canva with Brand Kit `YOUR_CANVA_BRAND_KIT_ID`, invideo AI, Figma, Google Drive/Docs/Slides, Gmail, GitHub `ajit32`, Linear), items needing sign-in (Calendar, Sheets, Notion), ElevenLabs, and Windows system shortcuts.
- **Start Menu Auto-Scanner**: Scans installed `.lnk` apps from your Windows Start Menu and lets you pin any local video editor or tool in one click.
- **Workflow Combos**: Launch multiple tools together (e.g., *Reels Studio Setup*, *Exam Script & Slides Flow*, *Voiceover & Media Prep*).
- **90% Auto Exam Reels Studio (`reel_templates.json`)**: Generate complete Reel project packs (`script.md`, `slides_outline.txt`, `subtitles.srt`, `voice_text.txt`, `media_manifest.json`, `antigravity_prompt.txt`) for **Banking & SSC** in English or Hinglish — single reel or **7-Day Batch**.
- **Media Inbox (`Media_Inbox/`)**: Drag & drop your videos, reference reels, photos, and voice samples from the UI and auto-attach them to generated Reel packs.
- **Voice Studio**:
  - **Free Offline Windows TTS**: Generates real `.wav` voiceovers directly inside each Reel pack using Windows `System.Speech` (no API key needed).
  - **Browser Speech Preview**: Audition scripts instantly in the dashboard.
  - **ElevenLabs (Optional)**: Save your Voice ID and API key locally in `.secrets/elevenlabs.json` (gitignored) to generate MP3 voiceovers once you add credits or a free key.

## GitHub Actions Automation (Daily Exam Reels + CI)
This project includes a ready-to-run workflow at `.github/workflows/daily-exam-reels.yml` and a headless generator at `scripts/generate_daily_reel.js`:
- **On every push / PR:** syntax-checks `server.js`, `app.js`, and `scripts/generate_daily_reel.js`, and validates `catalog.json` and `reel_templates.json`.
- **Daily at 07:00 AM IST (or manual Run workflow):** generates a fresh **Banking / SSC / English** Reel Pack (`script.md`, `slides_outline.txt`, `subtitles.srt`, `voice_text.txt`, `antigravity_prompt.txt`) and uploads it as a downloadable **Actions artifact** kept for 30 days.
- Run locally anytime with: `node scripts/generate_daily_reel.js --exam Both --language hi --duration 45`

## Security Notes
- Server binds strictly to **`127.0.0.1:4848`** (local laptop only).
- `.secrets/`, `Media_Inbox/`, and `Reels_Output/` are listed in `.gitignore`.
- No passwords or banking info are stored in `catalog.json`.
