'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { execFile, spawn } = require('child_process');
const { URL } = require('url');

const BASE_DIR = __dirname;
const HOST = '127.0.0.1';
const PORT = 4848;

const CATALOG_PATH = path.join(BASE_DIR, 'catalog.json');
const TEMPLATES_PATH = path.join(BASE_DIR, 'reel_templates.json');
const REELS_DIR = path.join(BASE_DIR, 'Reels_Output');
const MEDIA_DIR = path.join(BASE_DIR, 'Media_Inbox');
const SECRETS_DIR = path.join(BASE_DIR, '.secrets');
const ELEVEN_CFG_PATH = path.join(SECRETS_DIR, 'elevenlabs.json');

const MEDIA_BUCKETS = ['videos', 'reference_reels', 'photos', 'voice_samples', 'pdfs'];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.srt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.pdf': 'application/pdf'
};

function ensureDirs() {
  [REELS_DIR, MEDIA_DIR, SECRETS_DIR].forEach((d) => {
    if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
  });
  MEDIA_BUCKETS.forEach((b) => {
    const p = path.join(MEDIA_DIR, b);
    if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
  });
}

function readJson(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJson(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function sendJson(res, status, data) {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(payload);
}

function readBody(req, maxBytes = 60 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Request payload too large (max 60 MB).'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function slugify(text) {
  return String(text || 'reel')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'reel';
}

function sanitizeFileName(name) {
  const base = path.basename(String(name || 'upload.bin')).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
  return base.slice(0, 120) || 'upload.bin';
}

function isInsideDir(targetPath, parentDir) {
  const resolvedParent = path.resolve(parentDir);
  const resolvedTarget = path.resolve(targetPath);
  return resolvedTarget === resolvedParent || resolvedTarget.startsWith(resolvedParent + path.sep);
}

function findChromiumBrowser() {
  const candidates = [
    path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Google', 'Chrome', 'Application', 'chrome.exe')
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
}

function openUrl(targetUrl, appMode) {
  let parsed;
  try {
    parsed = new URL(targetUrl);
  } catch {
    throw new Error('Invalid URL.');
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('Only http/https URLs can be launched.');
  }
  if (appMode) {
    const browser = findChromiumBrowser();
    if (browser) {
      const child = spawn(browser, [`--app=${parsed.toString()}`], { detached: true, stdio: 'ignore' });
      child.unref();
      return;
    }
  }
  const child = spawn('cmd.exe', ['/c', 'start', '', parsed.toString()], { detached: true, stdio: 'ignore' });
  child.unref();
}

function openPath(rawPath) {
  const resolved = rawPath.startsWith('./') || rawPath.startsWith('.\\')
    ? path.resolve(BASE_DIR, rawPath)
    : path.resolve(rawPath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Path not found: ${resolved}`);
  }
  const child = spawn('cmd.exe', ['/c', 'start', '', resolved], { detached: true, stdio: 'ignore' });
  child.unref();
}

function runSystemAction(action) {
  const profile = process.env.USERPROFILE || '';
  const actions = {
    explorer: () => spawn('explorer.exe', [], { detached: true, stdio: 'ignore' }).unref(),
    videos: () => openPath(path.join(profile, 'Videos')),
    downloads: () => openPath(path.join(profile, 'Downloads')),
    desktop: () => openPath(path.join(profile, 'Desktop')),
    calc: () => spawn('calc.exe', [], { detached: true, stdio: 'ignore' }).unref(),
    taskmgr: () => spawn('taskmgr.exe', [], { detached: true, stdio: 'ignore' }).unref(),
    snippingtool: () => spawn('cmd.exe', ['/c', 'start', '', 'ms-screenclip:'], { detached: true, stdio: 'ignore' }).unref(),
    settings: () => spawn('cmd.exe', ['/c', 'start', '', 'ms-settings:'], { detached: true, stdio: 'ignore' }).unref(),
    terminal: () => spawn('cmd.exe', ['/c', 'start', '', 'powershell.exe'], { detached: true, stdio: 'ignore' }).unref()
  };
  const fn = actions[action];
  if (!fn) throw new Error(`Unknown system action: ${action}`);
  fn();
}

function launchItem(item) {
  if (!item || !item.type || !item.target) throw new Error('Invalid launch target.');
  if (item.type === 'web') return openUrl(item.target, Boolean(item.appMode));
  if (item.type === 'folder' || item.type === 'local') return openPath(item.target);
  if (item.type === 'action') return runSystemAction(item.target);
  throw new Error(`Unsupported item type: ${item.type}`);
}

function scanStartMenu() {
  return new Promise((resolve) => {
    const psScript = [
      "$paths = @(\"$env:ProgramData\\Microsoft\\Windows\\Start Menu\\Programs\", \"$env:APPDATA\\Microsoft\\Windows\\Start Menu\\Programs\")",
      "$items = Get-ChildItem -Path $paths -Filter *.lnk -Recurse -ErrorAction SilentlyContinue |",
      "Where-Object { $_.BaseName -notmatch 'Uninstall|ReadMe|Help|Website|Documentation' } |",
      "Sort-Object BaseName -Unique | Select-Object -First 150 |",
      "ForEach-Object { [PSCustomObject]@{ name = $_.BaseName; path = $_.FullName; folder = $_.Directory.Name } }",
      "$items | ConvertTo-Json -Compress"
    ].join(' ');
    execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', psScript], { timeout: 15000, maxBuffer: 4 * 1024 * 1024 }, (err, stdout) => {
      if (err || !stdout || !stdout.trim()) return resolve([]);
      try {
        const parsed = JSON.parse(stdout.trim());
        resolve(Array.isArray(parsed) ? parsed : [parsed]);
      } catch {
        resolve([]);
      }
    });
  });
}

function generateWindowsTts(text, outWavPath, rate = 0) {
  return new Promise((resolve, reject) => {
    const safeRate = Math.max(-6, Math.min(6, Math.round(Number(rate) || 0)));
    const txtPath = outWavPath + '.tmp.txt';
    fs.writeFileSync(txtPath, text, 'utf8');
    const safeTxt = txtPath.replace(/'/g, "''");
    const safeWav = outWavPath.replace(/'/g, "''");
    const psScript = [
      'Add-Type -AssemblyName System.Speech;',
      '$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer;',
      `$synth.Rate = ${safeRate};`,
      `$text = [System.IO.File]::ReadAllText('${safeTxt}', [System.Text.Encoding]::UTF8);`,
      `$synth.SetOutputToWaveFile('${safeWav}');`,
      '$synth.Speak($text);',
      '$synth.Dispose();'
    ].join(' ');
    execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', psScript], { timeout: 45000 }, (err) => {
      try { fs.unlinkSync(txtPath); } catch {}
      if (err) return reject(err);
      resolve(outWavPath);
    });
  });
}

function formatSrtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const hrs = String(Math.floor(s / 3600)).padStart(2, '0');
  const mins = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const secs = String(s % 60).padStart(2, '0');
  return `${hrs}:${mins}:${secs},000`;
}

function buildReelFiles(opts, tpl) {
  const lang = opts.language === 'en' ? 'en' : 'hi';
  const duration = Number(opts.duration) || 45;
  const exam = opts.exam || tpl.exam || 'Banking & SSC';
  const subject = opts.subject || tpl.subject || 'Competitive Exam';
  const topic = (opts.customTopic && opts.customTopic.trim()) || tpl.topic;

  const hook = lang === 'en' ? tpl.hook_en : tpl.hook_hi;
  const concept = lang === 'en' ? tpl.concept_en : tpl.concept_hi;
  const example = lang === 'en' ? tpl.example_en : tpl.example_hi;
  const tip = lang === 'en' ? tpl.tip_en : tpl.tip_hi;
  const cta = lang === 'en' ? tpl.cta_en : tpl.cta_hi;

  const beats = [
    { label: 'HOOK', ratio: 0.14, text: hook, visual: 'Realistic talking-head / teacher photo of Ajit Singh with bold clean headline text.' },
    { label: 'CONCEPT / RULE', ratio: 0.28, text: concept, visual: 'Clean chalk/whiteboard style card or real classroom slide overlay (minimal animation).' },
    { label: 'WORKED EXAMPLE', ratio: 0.30, text: example, visual: 'Step-by-step neat reveal over realistic background photo/video clip.' },
    { label: 'EXAM TIP', ratio: 0.14, text: tip, visual: 'Subtle bottom-third highlight badge: EXAM TIP.' },
    { label: 'CALL TO ACTION', ratio: 0.14, text: cta, visual: 'Closing frame with Ajit Singh photo, Institute name & Save/Follow prompt.' }
  ];

  let cursor = 0;
  const srtLines = [];
  const slideLines = [];
  const scriptSections = [];

  beats.forEach((b, idx) => {
    const start = cursor;
    const end = idx === beats.length - 1 ? duration : Math.min(duration, Math.round(cursor + duration * b.ratio));
    cursor = end;
    srtLines.push(`${idx + 1}\n${formatSrtTime(start)} --> ${formatSrtTime(end)}\n${b.text}\n`);
    slideLines.push(`Slide ${idx + 1} [${start}s-${end}s] — ${b.label}\nOn-Screen Text: ${b.text}\nVisual Style: ${b.visual}\n`);
    scriptSections.push(`## ${idx + 1}. ${b.label} (${start}s – ${end}s)\n**Voiceover:** ${b.text}\n\n**Visual Direction:** ${b.visual}\n`);
  });

  const media = opts.selectedMedia || {};
  const mediaList = [];
  MEDIA_BUCKETS.forEach((bucket) => {
    (media[bucket] || []).forEach((fname) => {
      mediaList.push(`- [${bucket}] ${path.join('Media_Inbox', bucket, fname)}`);
    });
  });
  const mediaBlock = mediaList.length > 0 ? mediaList.join('\n') : '- (No specific files selected — add photos, clips, voice sample, or PDFs in Media Inbox)';

  const styleNote = opts.realisticStyle === false
    ? 'Clean educational motion style.'
    : 'REALISTIC, student-engaging educator style — authentic photos/videos of Ajit Singh, crisp high-contrast typography, minimal natural cuts/dissolves, NOT overly animated or cartoonish.';

  const scriptMd = [
    `# ${topic}`,
    `- **Creator / Educator:** Ajit Singh (Banking & SSC Institute)`,
    `- **Exam Target:** ${exam}`,
    `- **Subject:** ${subject}`,
    `- **Language:** ${lang === 'en' ? 'English' : 'Hinglish'}`,
    `- **Duration:** ${duration}s | **Format:** 9:16 Vertical Reel (1080×1920)`,
    `- **Visual Style:** ${styleNote}`,
    ``,
    ...scriptSections,
    `## Attached Media & Study PDFs`,
    mediaBlock,
    ``
  ].join('\n');

  const voiceText = beats.map((b) => b.text).join(' ');

  const promptTxt = [
    `Create a realistic ${duration}-second vertical (9:16) educational Instagram/YouTube Reel for Ajit Singh's Banking & SSC Institute.`,
    `Exam: ${exam} | Subject: ${subject} | Language: ${lang === 'en' ? 'English' : 'Hinglish'}`,
    `Topic: ${topic}`,
    `Style: ${styleNote}`,
    `Brand Kit: Use my connected Canva Brand Kit (kAHac3YVXUY) for clean title styling, and save script/notes to Google Docs if helpful.`,
    `Media & Reference PDFs to use:`,
    mediaBlock,
    ``,
    `Narration Script:`,
    voiceText,
    ``,
    `Scenes:`,
    slideLines.join('\n')
  ].join('\n');

  return {
    title: topic,
    exam,
    subject,
    language: lang,
    duration,
    scriptMd,
    slidesOutline: slideLines.join('\n'),
    srt: srtLines.join('\n'),
    voiceText,
    promptTxt,
    mediaManifest: {
      createdAt: new Date().toISOString(),
      title: topic,
      exam,
      subject,
      language: lang,
      duration,
      realisticStyle: opts.realisticStyle !== false,
      attachedMedia: media
    }
  };
}

function listMedia() {
  const result = {};
  MEDIA_BUCKETS.forEach((bucket) => {
    const dir = path.join(MEDIA_DIR, bucket);
    try {
      result[bucket] = fs.readdirSync(dir)
        .filter((f) => !f.startsWith('.'))
        .map((name) => {
          const stat = fs.statSync(path.join(dir, name));
          return { name, size: stat.size, modifiedAt: stat.mtime.toISOString(), bucket };
        })
        .sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
    } catch {
      result[bucket] = [];
    }
  });
  return result;
}

function listReels() {
  try {
    return fs.readdirSync(REELS_DIR, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => {
        const folderPath = path.join(REELS_DIR, d.name);
        const manifest = readJson(path.join(folderPath, 'media_manifest.json'), {});
        const files = fs.readdirSync(folderPath);
        return {
          id: d.name,
          folderPath,
          title: manifest.title || d.name,
          exam: manifest.exam || 'General',
          subject: manifest.subject || '',
          language: manifest.language || 'hi',
          duration: manifest.duration || 45,
          createdAt: manifest.createdAt || '',
          hasWav: files.includes('voiceover.wav'),
          hasMp3: files.includes('voiceover.mp3'),
          files
        };
      })
      .sort((a, b) => b.id.localeCompare(a.id));
  } catch {
    return [];
  }
}

async function generateElevenLabsMp3(text, outMp3Path) {
  const cfg = readJson(ELEVEN_CFG_PATH, null);
  if (!cfg || !cfg.apiKey || !cfg.voiceId) {
    throw new Error('ElevenLabs API key or Voice ID is not configured yet.');
  }
  const resp = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(cfg.voiceId)}`, {
    method: 'POST',
    headers: {
      'xi-api-key': cfg.apiKey,
      'Content-Type': 'application/json',
      'Accept': 'audio/mpeg'
    },
    body: JSON.stringify({
      text,
      model_id: cfg.modelId || 'eleven_multilingual_v2'
    })
  });
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`ElevenLabs error (${resp.status}): ${errText.slice(0, 200)}`);
  }
  const buf = Buffer.from(await resp.arrayBuffer());
  fs.writeFileSync(outMp3Path, buf);
  return outMp3Path;
}

async function handleApi(req, res, urlObj) {
  const pathname = urlObj.pathname;

  if (req.method === 'GET' && pathname === '/api/catalog') {
    return sendJson(res, 200, readJson(CATALOG_PATH, { items: [], workflows: [] }));
  }

  if (req.method === 'POST' && pathname === '/api/catalog') {
    const body = JSON.parse((await readBody(req)).toString('utf8'));
    writeJson(CATALOG_PATH, body);
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === 'GET' && pathname === '/api/templates') {
    return sendJson(res, 200, readJson(TEMPLATES_PATH, { topics: [] }));
  }

  if (req.method === 'GET' && pathname === '/api/scan') {
    const apps = await scanStartMenu();
    return sendJson(res, 200, { apps });
  }

  if (req.method === 'POST' && pathname === '/api/launch') {
    const body = JSON.parse((await readBody(req)).toString('utf8'));
    launchItem(body);
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === 'POST' && pathname === '/api/workflow') {
    const body = JSON.parse((await readBody(req)).toString('utf8'));
    const catalog = readJson(CATALOG_PATH, { items: [], workflows: [] });
    const wf = (catalog.workflows || []).find((w) => w.id === body.id);
    if (!wf) return sendJson(res, 404, { error: 'Workflow not found.' });
    const errors = [];
    for (const id of wf.itemIds || []) {
      const item = (catalog.items || []).find((i) => i.id === id);
      if (!item) continue;
      try {
        launchItem(item);
      } catch (e) {
        errors.push(`${item.name}: ${e.message}`);
      }
    }
    return sendJson(res, 200, { ok: true, errors });
  }

  if (req.method === 'GET' && pathname === '/api/media') {
    return sendJson(res, 200, { buckets: listMedia() });
  }

  if (req.method === 'POST' && pathname === '/api/media/upload') {
    const body = JSON.parse((await readBody(req)).toString('utf8'));
    const bucket = MEDIA_BUCKETS.includes(body.bucket) ? body.bucket : 'videos';
    const fileName = sanitizeFileName(body.fileName);
    const dataUrl = String(body.dataBase64 || '');
    const base64Part = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
    const buffer = Buffer.from(base64Part, 'base64');
    const dest = path.join(MEDIA_DIR, bucket, fileName);
    if (!isInsideDir(dest, MEDIA_DIR)) return sendJson(res, 400, { error: 'Invalid upload path.' });
    fs.writeFileSync(dest, buffer);
    return sendJson(res, 200, { ok: true, bucket, name: fileName, size: buffer.length });
  }

  if (req.method === 'POST' && pathname === '/api/media/open') {
    const body = JSON.parse((await readBody(req)).toString('utf8'));
    const bucket = MEDIA_BUCKETS.includes(body.bucket) ? body.bucket : '';
    const target = bucket ? path.join(MEDIA_DIR, bucket) : MEDIA_DIR;
    openPath(target);
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === 'GET' && pathname === '/api/reels/list') {
    return sendJson(res, 200, { reels: listReels() });
  }

  if (req.method === 'POST' && pathname === '/api/reels/open') {
    const body = JSON.parse((await readBody(req)).toString('utf8'));
    const folder = path.join(REELS_DIR, path.basename(String(body.id || '')));
    if (!isInsideDir(folder, REELS_DIR) || !fs.existsSync(folder)) {
      return sendJson(res, 404, { error: 'Reel folder not found.' });
    }
    openPath(folder);
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === 'GET' && pathname === '/api/reels/detail') {
    const id = path.basename(String(urlObj.searchParams.get('id') || ''));
    const folder = path.join(REELS_DIR, id);
    if (!isInsideDir(folder, REELS_DIR) || !fs.existsSync(folder)) {
      return sendJson(res, 404, { error: 'Reel not found.' });
    }
    const readSafe = (f) => {
      try { return fs.readFileSync(path.join(folder, f), 'utf8'); } catch { return ''; }
    };
    return sendJson(res, 200, {
      id,
      scriptMd: readSafe('script.md'),
      srt: readSafe('subtitles.srt'),
      slidesOutline: readSafe('slides_outline.txt'),
      promptTxt: readSafe('antigravity_prompt.txt'),
      voiceText: readSafe('voice_text.txt')
    });
  }

  if (req.method === 'POST' && pathname === '/api/reels/generate') {
    const body = JSON.parse((await readBody(req)).toString('utf8'));
    const templates = (readJson(TEMPLATES_PATH, { topics: [] }).topics) || [];
    if (templates.length === 0) return sendJson(res, 400, { error: 'No templates found.' });

    const count = body.batch ? Math.min(7, templates.length) : 1;
    let selectedTemplates;
    if (body.batch) {
      selectedTemplates = templates.slice(0, count);
    } else if (body.templateId) {
      const found = templates.find((t) => t.id === body.templateId);
      selectedTemplates = [found || templates[0]];
    } else {
      selectedTemplates = [templates[0]];
    }

    const created = [];
    for (let i = 0; i < selectedTemplates.length; i++) {
      const tpl = selectedTemplates[i];
      const pack = buildReelFiles(body, tpl);
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const id = `${stamp}_${String(i + 1).padStart(2, '0')}_${slugify(pack.title)}`;
      const folder = path.join(REELS_DIR, id);
      fs.mkdirSync(folder, { recursive: true });
      fs.writeFileSync(path.join(folder, 'script.md'), pack.scriptMd, 'utf8');
      fs.writeFileSync(path.join(folder, 'slides_outline.txt'), pack.slidesOutline, 'utf8');
      fs.writeFileSync(path.join(folder, 'subtitles.srt'), pack.srt, 'utf8');
      fs.writeFileSync(path.join(folder, 'voice_text.txt'), pack.voiceText, 'utf8');
      fs.writeFileSync(path.join(folder, 'antigravity_prompt.txt'), pack.promptTxt, 'utf8');
      writeJson(path.join(folder, 'media_manifest.json'), pack.mediaManifest);

      let voiceStatus = 'skipped';
      if (body.voiceEngine === 'windows-tts') {
        try {
          const ttsRate = Number(body.voiceRate) ? Math.round((Number(body.voiceRate) - 1) * 5) : 0;
          await generateWindowsTts(pack.voiceText, path.join(folder, 'voiceover.wav'), ttsRate);
          voiceStatus = 'windows-wav-created';
        } catch (e) {
          voiceStatus = `windows-tts-error: ${e.message}`;
        }
      } else if (body.voiceEngine === 'elevenlabs') {
        try {
          await generateElevenLabsMp3(pack.voiceText, path.join(folder, 'voiceover.mp3'));
          voiceStatus = 'elevenlabs-mp3-created';
        } catch (e) {
          voiceStatus = `elevenlabs-error: ${e.message}`;
        }
      }

      created.push({
        id,
        folderPath: folder,
        title: pack.title,
        voiceStatus,
        scriptMd: pack.scriptMd,
        srt: pack.srt,
        promptTxt: pack.promptTxt
      });
    }

    if (body.openFolder && created[0]) {
      try { openPath(created[0].folderPath); } catch {}
    }

    return sendJson(res, 200, { ok: true, created });
  }

  if (req.method === 'GET' && pathname === '/api/voice/config') {
    const cfg = readJson(ELEVEN_CFG_PATH, {});
    return sendJson(res, 200, {
      configured: Boolean(cfg.apiKey && cfg.voiceId),
      voiceId: cfg.voiceId || '',
      modelId: cfg.modelId || 'eleven_multilingual_v2',
      hasApiKey: Boolean(cfg.apiKey)
    });
  }

  if (req.method === 'POST' && pathname === '/api/voice/config') {
    const body = JSON.parse((await readBody(req)).toString('utf8'));
    const existing = readJson(ELEVEN_CFG_PATH, {});
    const next = {
      voiceId: String(body.voiceId || existing.voiceId || '').trim(),
      modelId: String(body.modelId || existing.modelId || 'eleven_multilingual_v2').trim(),
      apiKey: body.apiKey ? String(body.apiKey).trim() : (existing.apiKey || '')
    };
    writeJson(ELEVEN_CFG_PATH, next);
    return sendJson(res, 200, { ok: true, configured: Boolean(next.apiKey && next.voiceId) });
  }

  return sendJson(res, 404, { error: 'Not found' });
}

function serveStatic(res, pathname) {
  const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const fullPath = path.resolve(BASE_DIR, rel);
  if (!isInsideDir(fullPath, BASE_DIR) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }
  const ext = path.extname(fullPath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(fullPath).pipe(res);
}

ensureDirs();

const server = http.createServer(async (req, res) => {
  try {
    const urlObj = new URL(req.url, `http://${HOST}:${PORT}`);
    if (urlObj.pathname.startsWith('/api/')) {
      await handleApi(req, res, urlObj);
      return;
    }
    serveStatic(res, urlObj.pathname);
  } catch (err) {
    sendJson(res, 500, { error: err.message || 'Internal server error' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Antigravity Creator Launcher running at http://${HOST}:${PORT}`);
});
