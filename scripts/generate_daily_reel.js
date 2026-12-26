'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const TEMPLATES_PATH = path.join(ROOT, 'reel_templates.json');
const OUTPUT_DIR = path.join(ROOT, 'Reels_Output');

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
    // Rotate deterministically by UTC day so every day produces a fresh Banking/SSC/English reel
    const dayIndex = Math.floor(Date.now() / (24 * 60 * 60 * 1000)) % pool.length;
    tpl = pool[dayIndex];
  }

  const hook = language === 'en' ? tpl.hook_en : tpl.hook_hi;
  const concept = language === 'en' ? tpl.concept_en : tpl.concept_hi;
  const example = language === 'en' ? tpl.example_en : tpl.example_hi;
  const tip = language === 'en' ? tpl.tip_en : tpl.tip_hi;
  const cta = language === 'en' ? tpl.cta_en : tpl.cta_hi;

  const beats = [
    { label: 'HOOK', ratio: 0.14, text: hook, visual: 'Realistic educator photo/clip of Ajit Singh with clean bold headline.' },
    { label: 'CONCEPT / RULE', ratio: 0.28, text: concept, visual: 'Minimal whiteboard/slide overlay (realistic classroom style).' },
    { label: 'WORKED EXAMPLE', ratio: 0.30, text: example, visual: 'Step-by-step neat reveal over realistic clip/photo.' },
    { label: 'EXAM TIP', ratio: 0.14, text: tip, visual: 'Subtle bottom-third badge: EXAM TIP.' },
    { label: 'CALL TO ACTION', ratio: 0.14, text: cta, visual: 'Closing frame with Ajit Singh photo & Banking/SSC Institute branding.' }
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
    slides.push(`Slide ${idx + 1} [${start}s-${end}s] — ${b.label}\nOn-Screen Text: ${b.text}\nVisual Style: ${b.visual}\n`);
    scriptSections.push(`## ${idx + 1}. ${b.label} (${start}s – ${end}s)\n**Voiceover:** ${b.text}\n\n**Visual Direction:** ${b.visual}\n`);
  });

  const dateStamp = new Date().toISOString().slice(0, 10);
  const folderName = `${dateStamp}_daily_${slugify(tpl.topic)}`;
  const folder = path.join(OUTPUT_DIR, folderName);
  fs.mkdirSync(folder, { recursive: true });

  const voiceText = beats.map((b) => b.text).join(' ');
  const styleNote = 'REALISTIC, student-engaging educator style — authentic photos/videos of Ajit Singh, clean typography, minimal natural transitions (not overly animated).';

  const scriptMd = [
    `# ${tpl.topic}`,
    `- **Date:** ${dateStamp}`,
    `- **Educator:** Ajit Singh (Banking & SSC Institute)`,
    `- **Exam:** ${tpl.exam} | **Subject:** ${tpl.subject}`,
    `- **Language:** ${language === 'en' ? 'English' : 'Hinglish'} | **Duration:** ${duration}s`,
    `- **Style:** ${styleNote}`,
    '',
    ...scriptSections
  ].join('\n');

  const promptTxt = [
    `Create a realistic ${duration}-second vertical (9:16) educational Reel for Ajit Singh's Banking & SSC Institute.`,
    `Exam: ${tpl.exam} | Subject: ${tpl.subject} | Language: ${language === 'en' ? 'English' : 'Hinglish'}`,
    `Topic: ${tpl.topic}`,
    `Style: ${styleNote}`,
    `Brand Kit: Use Canva Brand Kit YOUR_CANVA_BRAND_KIT_ID.`,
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
      source: 'github-actions-or-cli',
      title: tpl.topic,
      exam: tpl.exam,
      subject: tpl.subject,
      language,
      duration
    }, null, 2),
    'utf8'
  );

  console.log(`Generated daily reel pack: ${folder}`);
  console.log(`Topic: [${tpl.exam} | ${tpl.subject}] ${tpl.topic}`);
}

main();
