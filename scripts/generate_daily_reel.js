'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const TEMPLATES_PATH = path.join(ROOT, 'reel_templates.json');
const OUTPUT_DIR = path.join(ROOT, 'Reels_Output');
const DOCS_DATA_DIR = path.join(ROOT, 'docs', 'data');
const FEED_PATH = path.join(DOCS_DATA_DIR, 'reels.json');

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const val = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'true';
      args[key] = val;
    }
  }
  return args;
}

function slugify(text) {
  return String(text || 'reel')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'reel';
}

function formatSrtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const hrs = String(Math.floor(s / 3600)).padStart(2, '0');
  const mins = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const secs = String(s % 60).padStart(2, '0');
  return `${hrs}:${mins}:${secs},000`;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const data = JSON.parse(fs.readFileSync(TEMPLATES_PATH, 'utf8'));
  const allTopics = Array.isArray(data.topics) ? data.topics : [];
  if (!allTopics.length) throw new Error('No templates found in reel_templates.json');

  const examFilter = args.exam || 'Both';
  const language = args.language === 'en' ? 'en' : 'hi';
  const duration = Number(args.duration) || 45;

  let pool = allTopics;
  if (examFilter !== 'Both') {
    const filtered = allTopics.filter((t) => t.exam === 'Both' || t.exam === examFilter);
    if (filtered.length) pool = filtered;
  }

  let tpl;
  if (args.templateId) {
    tpl = allTopics.find((t) => t.id === args.templateId);
  }
  if (!tpl) {
    const dayIndex = Math.floor(Date.now() / (24 * 60 * 60 * 1000)) % pool.length;
    tpl = pool[dayIndex];
  }

  const hook = language === 'en' ? tpl.hook_en : tpl.hook_hi;
  const concept = language === 'en' ? tpl.concept_en : tpl.concept_hi;
  const example = language === 'en' ? tpl.example_en : tpl.example_hi;
  const tip = language === 'en' ? tpl.tip_en : tpl.tip_hi;
  const cta = language === 'en' ? tpl.cta_en : tpl.cta_hi;

  const beats = [
    { label: 'HOOK', ratio: 0.14, text: hook, visual: 'Ajit Singh photo/clip with clean bold headline.' },
    { label: 'CONCEPT / RULE', ratio: 0.28, text: concept, visual: 'Clean classroom whiteboard/slide overlay.' },
    { label: 'WORKED EXAMPLE', ratio: 0.30, text: example, visual: 'Step-by-step neat reveal over realistic background.' },
    { label: 'EXAM TIP', ratio: 0.14, text: tip, visual: 'Subtle bottom highlight badge: EXAM TIP.' },
    { label: 'CALL TO ACTION', ratio: 0.14, text: cta, visual: 'Closing frame with Ajit Singh photo & Institute name.' }
  ];

  let cursor = 0;
  const srt = [];
  const slides = [];
  const scriptSections = [];

  beats.forEach((b, idx) => {
    const start = cursor;
    const end = idx === beats.length - 1 ? duration : Math.min(duration, Math.round(cursor + duration * b.ratio));
    cursor = end;
    srt.push(`${idx + 1}\n${formatSrtTime(start)} --> ${formatSrtTime(end)}\n${b.text}\n`);
    slides.push(`Slide ${idx + 1} [${start}s-${end}s] — ${b.label}\nText: ${b.text}\nVisual: ${b.visual}\n`);
    scriptSections.push(`## ${idx + 1}. ${b.label} (${start}s – ${end}s)\n**Voiceover:** ${b.text}\n\n**Visual:** ${b.visual}\n`);
  });

  const dateStamp = new Date().toISOString().slice(0, 10);
  const folderName = `${dateStamp}_daily_${slugify(tpl.topic)}`;
  const folder = path.join(OUTPUT_DIR, folderName);
  fs.mkdirSync(folder, { recursive: true });
  fs.mkdirSync(DOCS_DATA_DIR, { recursive: true });

  const voiceText = beats.map((b) => b.text).join(' ');
  const styleNote = 'Realistic, student-engaging educator style — authentic photos/videos of Ajit Singh, clean typography, minimal natural motion.';

  const scriptMd = [
    `# ${tpl.topic}`,
    `- **Date:** ${dateStamp}`,
    `- **Educator:** Ajit Singh — English for Banking & SSC`,
    `- **Exam:** ${tpl.exam} | **Subject:** ${tpl.subject}`,
    `- **Language:** ${language === 'en' ? 'English' : 'Hinglish'} | **Duration:** ${duration}s`,
    `- **Style:** ${styleNote}`,
    '',
    ...scriptSections
  ].join('\n');

  const promptTxt = [
    `Create a realistic ${duration}-second vertical (9:16) educational Reel for Ajit Singh — English for Banking & SSC.`,
    `Exam: ${tpl.exam} | Subject: ${tpl.subject} | Language: ${language === 'en' ? 'English' : 'Hinglish'}`,
    `Topic: ${tpl.topic}`,
    `Style: ${styleNote}`,
    '',
    'Narration Script:',
    voiceText,
    '',
    'Scenes:',
    slides.join('\n')
  ].join('\n');

  fs.writeFileSync(path.join(folder, 'script.md'), scriptMd, 'utf8');
  fs.writeFileSync(path.join(folder, 'slides_outline.txt'), slides.join('\n'), 'utf8');
  fs.writeFileSync(path.join(folder, 'subtitles.srt'), srt.join('\n'), 'utf8');
  fs.writeFileSync(path.join(folder, 'voice_text.txt'), voiceText, 'utf8');
  fs.writeFileSync(path.join(folder, 'antigravity_prompt.txt'), promptTxt, 'utf8');
  fs.writeFileSync(
    path.join(folder, 'media_manifest.json'),
    JSON.stringify({
      createdAt: new Date().toISOString(),
      source: 'github-actions-online',
      title: tpl.topic,
      exam: tpl.exam,
      subject: tpl.subject,
      language,
      duration
    }, null, 2),
    'utf8'
  );

  // Update live online dashboard feed (docs/data/reels.json)
  let feed = { updatedAt: '', reels: [] };
  try {
    if (fs.existsSync(FEED_PATH)) {
      feed = JSON.parse(fs.readFileSync(FEED_PATH, 'utf8'));
    }
  } catch {
    feed = { updatedAt: '', reels: [] };
  }

  const entry = {
    id: `${dateStamp}-${tpl.id}-${language}-${duration}`,
    date: dateStamp,
    createdAt: new Date().toISOString(),
    title: tpl.topic,
    exam: tpl.exam,
    subject: tpl.subject,
    language: language === 'en' ? 'English' : 'Hinglish',
    duration,
    voiceText,
    scriptMd,
    slidesText: slides.join('\n'),
    srtText: srt.join('\n'),
    promptTxt
  };

  const existingList = Array.isArray(feed.reels) ? feed.reels : [];
  const nextList = [entry, ...existingList.filter((r) => r.id !== entry.id)].slice(0, 14);
  fs.writeFileSync(FEED_PATH, JSON.stringify({
    updatedAt: new Date().toISOString(),
    institute: 'Ajit Singh — English for Banking & SSC',
    schedule: 'Every day at 07:00 AM IST (Automatic)',
    reels: nextList
  }, null, 2), 'utf8');

  console.log(`Generated daily reel pack: ${folder}`);
  console.log(`Updated online feed: ${FEED_PATH} (${nextList.length} reels)`);
  console.log(`Topic: [${tpl.exam} | ${tpl.subject}] ${tpl.topic}`);
}

main();
