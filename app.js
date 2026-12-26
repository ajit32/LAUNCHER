'use strict';

const BUCKET_LABELS = {
  videos: 'My Videos',
  reference_reels: 'Reference Reels',
  photos: 'My Photos',
  voice_samples: 'Voice Samples',
  pdfs: 'Study PDFs (English / Exam)'
};

const TIER_LABELS = {
  connected: 'Connected',
  free: 'Free',
  subscribed: 'Subscribed',
  local: 'Local',
  'needs-signin': 'Needs Sign-In'
};

const state = {
  catalog: { items: [], workflows: [], antigravity: {} },
  templates: [],
  media: {},
  reels: [],
  discoveredApps: [],
  activeCategory: 'All',
  activeTier: 'all',
  search: '',
  previewMode: 'script',
  currentPreview: { scriptMd: '', srt: '', promptTxt: '' }
};

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => {
    if (k === 'className') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v !== undefined && v !== null) node.setAttribute(k, String(v));
  });
  children.forEach((c) => {
    if (typeof c === 'string') node.appendChild(document.createTextNode(c));
    else if (c) node.appendChild(c);
  });
  return node;
}

let toastTimer;
function showToast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
}

async function api(url, opts) {
  const res = await fetch(url, opts);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

function fmtSize(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function switchTab(name) {
  $$('.tab').forEach((btn) => {
    const active = btn.dataset.tab === name;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  $$('.panel').forEach((p) => {
    const active = p.id === `panel-${name}`;
    p.classList.toggle('is-active', active);
    p.hidden = !active;
  });
}

function renderWorkflows() {
  const grid = $('#workflowGrid');
  grid.replaceChildren();
  (state.catalog.workflows || []).forEach((wf) => {
    const card = el('button', {
      type: 'button',
      className: 'workflow-card',
      onClick: async () => {
        try {
          const res = await api('/api/workflow', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: wf.id })
          });
          if (res.errors && res.errors.length) showToast(`Launched with notes: ${res.errors[0]}`);
          else showToast(`Launched workflow: ${wf.name}`);
        } catch (e) {
          showToast(e.message);
        }
      }
    }, [
      el('div', { className: 'wf-title', text: `${wf.icon || '⚡'} ${wf.name}` }),
      el('div', { className: 'wf-desc', text: wf.description || '' })
    ]);
    grid.appendChild(card);
  });
}

function createAppCard(item, compact = false) {
  const badgeClass = `badge badge-${item.tier || 'local'}`;
  const launchBtn = el('button', {
    type: 'button',
    className: 'btn btn-primary btn-sm',
    text: item.type === 'folder' ? 'Open Folder' : 'Launch',
    onClick: async () => {
      try {
        await api('/api/launch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(item)
        });
        showToast(`Opened ${item.name}`);
      } catch (e) {
        showToast(e.message);
      }
    }
  });

  const pinBtn = el('button', {
    type: 'button',
    className: 'btn btn-secondary btn-sm',
    text: item.pinned ? 'Unpin' : 'Pin',
    onClick: async () => {
      item.pinned = !item.pinned;
      await saveCatalog();
      renderHub();
    }
  });

  const editBtn = el('button', {
    type: 'button',
    className: 'btn btn-secondary btn-sm',
    text: 'Edit',
    onClick: () => openItemDialog(item)
  });

  return el('article', { className: 'app-card' }, [
    el('div', {}, [
      el('div', { className: 'app-top' }, [
        el('div', { className: 'app-icon', text: item.icon || '⚡' }),
        el('div', {}, [
          el('h3', { className: 'app-title', text: item.name }),
          el('div', { className: 'app-meta', text: item.account || item.category })
        ])
      ]),
      el('div', { className: 'badges', style: 'margin-top:0.65rem;' }, [
        el('span', { className: badgeClass, text: TIER_LABELS[item.tier] || item.tier }),
        el('span', { className: 'badge badge-local', text: item.type.toUpperCase() }),
        item.billing ? el('span', { className: 'badge badge-free', text: item.billing }) : null
      ]),
      !compact && item.description ? el('p', { className: 'app-desc', style: 'margin-top:0.6rem;', text: item.description }) : null
    ]),
    el('div', { className: 'app-actions' }, [
      launchBtn,
      el('div', { className: 'button-row' }, [pinBtn, compact ? null : editBtn])
    ])
  ]);
}

function renderCategories() {
  const cats = ['All', ...new Set((state.catalog.items || []).map((i) => i.category).filter(Boolean))];
  const row = $('#categoryChips');
  row.replaceChildren();
  cats.forEach((cat) => {
    row.appendChild(el('button', {
      type: 'button',
      className: `chip${state.activeCategory === cat ? ' is-active' : ''}`,
      text: cat,
      onClick: () => {
        state.activeCategory = cat;
        renderCategories();
        renderHub();
      }
    }));
  });
}

function renderHub() {
  renderWorkflows();
  const pinnedGrid = $('#pinnedGrid');
  pinnedGrid.replaceChildren();
  (state.catalog.items || []).filter((i) => i.pinned).forEach((i) => {
    pinnedGrid.appendChild(createAppCard(i, true));
  });

  const q = state.search.trim().toLowerCase();
  const filtered = (state.catalog.items || []).filter((item) => {
    if (state.activeCategory !== 'All' && item.category !== state.activeCategory) return false;
    if (state.activeTier !== 'all' && item.tier !== state.activeTier) return false;
    if (q) {
      const hay = [item.name, item.category, item.account, item.description, ...(item.tags || [])].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const appsGrid = $('#appsGrid');
  appsGrid.replaceChildren();
  filtered.forEach((i) => appsGrid.appendChild(createAppCard(i, false)));
  $('#itemCount').textContent = `${filtered.length} of ${(state.catalog.items || []).length} items`;
}

function renderTemplatesDropdown() {
  const examFilter = $('#reelExam').value;
  const select = $('#reelTemplate');
  select.replaceChildren();
  const matches = state.templates.filter((t) => examFilter === 'Both' || t.exam === 'Both' || t.exam === examFilter);
  matches.forEach((t) => {
    select.appendChild(el('option', {
      value: t.id,
      text: `[${t.exam} • ${t.subject}] ${t.topic}`
    }));
  });
}

function renderMediaChecklist() {
  const box = $('#reelMediaChecklist');
  box.replaceChildren();
  let total = 0;
  Object.keys(BUCKET_LABELS).forEach((bucket) => {
    const files = state.media[bucket] || [];
    files.forEach((f) => {
      total++;
      const cb = el('input', { type: 'checkbox', 'data-bucket': bucket, value: f.name });
      box.appendChild(el('label', { className: 'inline-check' }, [
        cb,
        el('span', { text: `[${BUCKET_LABELS[bucket]}] ${f.name} (${fmtSize(f.size)})` })
      ]));
    });
  });
  if (total === 0) {
    box.appendChild(el('span', { className: 'hint', text: 'No uploaded files yet — add your videos, photos, voice samples, or English PDFs in the Media & PDF Library tab.' }));
  }
}

function getSelectedMedia() {
  const selected = {};
  $$('#reelMediaChecklist input[type="checkbox"]:checked').forEach((cb) => {
    const b = cb.dataset.bucket;
    if (!selected[b]) selected[b] = [];
    selected[b].push(cb.value);
  });
  return selected;
}

function updatePreviewBox() {
  const box = $('#reelPreview');
  if (state.previewMode === 'srt') box.textContent = state.currentPreview.srt || 'No SRT content yet.';
  else if (state.previewMode === 'prompt') box.textContent = state.currentPreview.promptTxt || 'No Antigravity prompt yet.';
  else box.textContent = state.currentPreview.scriptMd || 'Generate or select a reel to preview its script.';
}

function renderReelsHistory() {
  const list = $('#reelsHistory');
  list.replaceChildren();
  if (!state.reels.length) {
    list.appendChild(el('span', { className: 'hint', text: 'No Reel packs generated yet.' }));
    return;
  }
  state.reels.slice(0, 15).forEach((r) => {
    list.appendChild(el('div', { className: 'list-row' }, [
      el('div', {}, [
        el('div', { text: r.title, style: 'font-weight:600;' }),
        el('div', { className: 'app-meta', text: `${r.exam} • ${r.subject} • ${r.duration}s${r.hasWav ? ' • WAV' : ''}${r.hasMp3 ? ' • MP3' : ''}` })
      ]),
      el('div', { className: 'button-row' }, [
        el('button', {
          type: 'button',
          className: 'btn btn-secondary btn-sm',
          text: 'Preview',
          onClick: async () => {
            const detail = await api(`/api/reels/detail?id=${encodeURIComponent(r.id)}`);
            state.currentPreview = detail;
            updatePreviewBox();
          }
        }),
        el('button', {
          type: 'button',
          className: 'btn btn-primary btn-sm',
          text: 'Open',
          onClick: () => api('/api/reels/open', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: r.id })
          })
        })
      ])
    ]));
  });
}

function renderMediaBuckets() {
  const grid = $('#mediaBucketsGrid');
  grid.replaceChildren();
  Object.entries(BUCKET_LABELS).forEach(([bucket, label]) => {
    const files = state.media[bucket] || [];
    const list = el('div', { className: 'media-list' });
    if (!files.length) {
      list.appendChild(el('span', { className: 'hint', text: 'Empty folder — upload files above.' }));
    } else {
      files.forEach((f) => {
        list.appendChild(el('div', { className: 'media-item' }, [
          el('span', { text: f.name }),
          el('span', { className: 'hint', text: fmtSize(f.size) })
        ]));
      });
    }
    grid.appendChild(el('div', { className: 'glass-card' }, [
      el('div', { className: 'section-head' }, [
        el('h3', { text: `${label} (${files.length})` }),
        el('button', {
          type: 'button',
          className: 'btn btn-secondary btn-sm',
          text: 'Open',
          onClick: () => api('/api/media/open', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ bucket })
          })
        })
      ]),
      list
    ]));
  });
}

function renderAccountsTab() {
  const ag = state.catalog.antigravity || {};
  $('#specModel').textContent = ag.model || 'Gemini Helium (High)';
  $('#specContext').textContent = ag.contextWindow || '1,048,576 tokens (1M pool)';
  $('#specOutput').textContent = ag.syncOutputLimit || '65,536 tokens (64K)';

  const items = state.catalog.items || [];
  const counts = { connected: 0, free: 0, subscribed: 0, 'needs-signin': 0, local: 0 };
  items.forEach((i) => { counts[i.tier] = (counts[i.tier] || 0) + 1; });

  const stats = $('#summaryStats');
  stats.replaceChildren(
    el('span', { className: 'stat-pill', text: `Connected: ${counts.connected}` }),
    el('span', { className: 'stat-pill', text: `Free: ${counts.free}` }),
    el('span', { className: 'stat-pill', text: `Subscribed: ${counts.subscribed}` }),
    el('span', { className: 'stat-pill', text: `Needs Sign-In: ${counts['needs-signin']}` })
  );

  const list = $('#accountsTable');
  list.replaceChildren();
  items.filter((i) => i.type === 'web').forEach((i) => {
    list.appendChild(el('div', { className: 'list-row' }, [
      el('div', {}, [
        el('div', { text: `${i.icon || '🌐'} ${i.name}`, style: 'font-weight:600;' }),
        el('div', { className: 'app-meta', text: `${i.account || '—'}${i.renewal ? ` • Renewal: ${i.renewal}` : ''}` })
      ]),
      el('span', { className: `badge badge-${i.tier}`, text: TIER_LABELS[i.tier] || i.tier })
    ]));
  });
}

async function saveCatalog() {
  await api('/api/catalog', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(state.catalog)
  });
}

function openItemDialog(item = null) {
  $('#itemDialogTitle').textContent = item ? `Edit ${item.name}` : 'Add Launcher Item';
  $('#itemId').value = item ? item.id : '';
  $('#itemName').value = item ? item.name : '';
  $('#itemIcon').value = item ? (item.icon || '⚡') : '⚡';
  $('#itemCategory').value = item ? item.category : 'Video Editing';
  $('#itemType').value = item ? item.type : 'web';
  $('#itemTarget').value = item ? item.target : '';
  $('#itemTier').value = item ? item.tier : 'free';
  $('#itemBilling').value = item ? (item.billing || '') : '';
  $('#itemAccount').value = item ? (item.account || '') : '';
  $('#itemRenewal').value = item ? (item.renewal || '') : '';
  $('#itemDescription').value = item ? (item.description || '') : '';
  $('#itemAppMode').checked = Boolean(item && item.appMode);
  $('#itemPinned').checked = Boolean(item && item.pinned);
  $('#btnDeleteItem').hidden = !item;
  $('#itemDialog').showModal();
}

function renderScanResults() {
  const q = $('#scanFilter').value.trim().toLowerCase();
  const box = $('#scanResults');
  box.replaceChildren();
  const apps = state.discoveredApps.filter((a) => !q || a.name.toLowerCase().includes(q));
  if (!apps.length) {
    box.appendChild(el('span', { className: 'hint', text: 'No matching apps found.' }));
    return;
  }
  apps.slice(0, 60).forEach((a) => {
    box.appendChild(el('div', { className: 'list-row' }, [
      el('div', {}, [
        el('div', { text: a.name, style: 'font-weight:600;' }),
        el('div', { className: 'app-meta', text: a.path })
      ]),
      el('div', { className: 'button-row' }, [
        el('button', {
          type: 'button',
          className: 'btn btn-secondary btn-sm',
          text: 'Open',
          onClick: () => api('/api/launch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ type: 'local', target: a.path })
          })
        }),
        el('button', {
          type: 'button',
          className: 'btn btn-primary btn-sm',
          text: '+ Add to Hub',
          onClick: async () => {
            const id = `local-${Date.now()}`;
            state.catalog.items.push({
              id,
              name: a.name,
              category: 'Installed Apps',
              type: 'local',
              target: a.path,
              appMode: false,
              tier: 'local',
              billing: '',
              renewal: '',
              account: 'Local Laptop',
              description: `Added from Start Menu (${a.folder || 'Programs'}).`,
              tags: ['local', 'installed'],
              pinned: false,
              icon: '🖥️'
            });
            await saveCatalog();
            renderCategories();
            renderHub();
            showToast(`Added ${a.name} to Launcher Hub`);
          }
        })
      ])
    ]));
  });
}

async function generateReels(batch) {
  const payload = {
    batch,
    exam: $('#reelExam').value,
    duration: Number($('#reelDuration').value),
    language: $('#reelLanguage').value,
    voiceEngine: $('#reelVoiceEngine').value,
    templateId: $('#reelTemplate').value,
    customTopic: $('#reelCustomTopic').value,
    realisticStyle: $('#reelRealistic').checked,
    openFolder: $('#reelOpenFolder').checked,
    selectedMedia: getSelectedMedia(),
    voiceRate: Number($('#voiceRate')?.value || 1),
    voicePitch: Number($('#voicePitch')?.value || 1)
  };
  showToast(batch ? 'Generating 7-day Banking & SSC batch…' : 'Generating Reel Pack…');
  try {
    const res = await api('/api/reels/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (res.created && res.created[0]) {
      state.currentPreview = res.created[0];
      updatePreviewBox();
    }
    const r = await api('/api/reels/list');
    state.reels = r.reels || [];
    renderReelsHistory();
    const voiceNote = res.created && res.created[0] ? ` (${res.created[0].voiceStatus})` : '';
    showToast(`Created ${res.created.length} Reel pack(s)${voiceNote}`);
  } catch (e) {
    showToast(e.message);
  }
}

async function loadVoiceConfig() {
  try {
    const cfg = await api('/api/voice/config');
    $('#elevenVoiceId').value = cfg.voiceId || '';
    $('#elevenModelId').value = cfg.modelId || 'eleven_multilingual_v2';
    $('#elevenStatus').textContent = cfg.configured
      ? 'ElevenLabs configured locally (.secrets/elevenlabs.json).'
      : 'Not configured yet — using Free Windows TTS & browser preview until you add a key.';
  } catch {
    $('#elevenStatus').textContent = 'Could not read voice config.';
  }
}

async function refreshMedia() {
  const data = await api('/api/media');
  state.media = data.buckets || {};
  renderMediaBuckets();
  renderMediaChecklist();
}

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function init() {
  try {
    const [catalog, tplData, reelData] = await Promise.all([
      api('/api/catalog'),
      api('/api/templates'),
      api('/api/reels/list')
    ]);
    state.catalog = catalog;
    state.templates = tplData.topics || [];
    state.reels = reelData.reels || [];
    renderCategories();
    renderHub();
    renderTemplatesDropdown();
    renderReelsHistory();
    renderAccountsTab();
    await Promise.all([refreshMedia(), loadVoiceConfig()]);
  } catch (e) {
    showToast(`Startup error: ${e.message}`);
  }

  $$('.tab').forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));

  $('#globalSearch').addEventListener('input', (e) => {
    state.search = e.target.value;
    switchTab('hub');
    renderHub();
  });

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      $('#globalSearch').focus();
    }
  });

  $$('[data-tier]').forEach((chip) => {
    chip.addEventListener('click', () => {
      state.activeTier = chip.dataset.tier;
      $$('[data-tier]').forEach((c) => c.classList.toggle('is-active', c === chip));
      renderHub();
    });
  });

  $$('[data-preview]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.previewMode = btn.dataset.preview;
      $$('[data-preview]').forEach((b) => b.classList.toggle('is-active', b === btn));
      updatePreviewBox();
    });
  });

  $('#reelExam').addEventListener('change', renderTemplatesDropdown);
  $('#reelForm').addEventListener('submit', (e) => { e.preventDefault(); generateReels(false); });
  $('#btnGenerateBatch').addEventListener('click', () => generateReels(true));
  $('#btnRefreshReels').addEventListener('click', async () => {
    const r = await api('/api/reels/list');
    state.reels = r.reels || [];
    renderReelsHistory();
  });

  $('#btnCopyPrompt').addEventListener('click', async () => {
    if (!state.currentPreview.promptTxt) return showToast('Generate or preview a reel first.');
    await navigator.clipboard.writeText(state.currentPreview.promptTxt);
    showToast('Antigravity prompt copied! Paste it into chat to create in Canva/invideo.');
  });

  $('#btnOpenReelsRoot').addEventListener('click', () => api('/api/launch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'folder', target: './Reels_Output' })
  }));

  $('#btnOpenMediaRoot').addEventListener('click', () => api('/api/media/open', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({})
  }));

  $('#mediaUploadForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const files = Array.from($('#uploadFileInput').files || []);
    const bucket = $('#uploadBucket').value;
    if (!files.length) return;
    for (const file of files) {
      if (file.size > 40 * 1024 * 1024) {
        showToast(`${file.name} is over 40 MB — copy large videos directly into Media_Inbox/${bucket}`);
        continue;
      }
      const dataBase64 = await readFileAsBase64(file);
      await api('/api/media/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bucket, fileName: file.name, dataBase64 })
      });
    }
    $('#uploadFileInput').value = '';
    await refreshMedia();
    showToast(`Uploaded ${files.length} file(s) to ${BUCKET_LABELS[bucket]}`);
  });

  $('#btnAddItem').addEventListener('click', () => openItemDialog(null));
  $('#btnCloseItemDialog').addEventListener('click', () => $('#itemDialog').close());
  $('#itemForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const existingId = $('#itemId').value;
    const item = {
      id: existingId || `custom-${Date.now()}`,
      name: $('#itemName').value.trim(),
      icon: $('#itemIcon').value.trim() || '⚡',
      category: $('#itemCategory').value.trim() || 'General',
      type: $('#itemType').value,
      target: $('#itemTarget').value.trim(),
      tier: $('#itemTier').value,
      billing: $('#itemBilling').value.trim(),
      account: $('#itemAccount').value.trim(),
      renewal: $('#itemRenewal').value,
      description: $('#itemDescription').value.trim(),
      appMode: $('#itemAppMode').checked,
      pinned: $('#itemPinned').checked,
      tags: []
    };
    if (existingId) {
      const idx = state.catalog.items.findIndex((i) => i.id === existingId);
      if (idx >= 0) state.catalog.items[idx] = { ...state.catalog.items[idx], ...item };
    } else {
      state.catalog.items.push(item);
    }
    await saveCatalog();
    $('#itemDialog').close();
    renderCategories();
    renderHub();
    renderAccountsTab();
    showToast(`Saved ${item.name}`);
  });

  $('#btnDeleteItem').addEventListener('click', async () => {
    const id = $('#itemId').value;
    state.catalog.items = state.catalog.items.filter((i) => i.id !== id);
    await saveCatalog();
    $('#itemDialog').close();
    renderCategories();
    renderHub();
    renderAccountsTab();
    showToast('Item deleted.');
  });

  $('#btnScanApps').addEventListener('click', async () => {
    $('#scanDialog').showModal();
    $('#scanResults').replaceChildren(el('span', { className: 'hint', text: 'Scanning Windows Start Menu…' }));
    const data = await api('/api/scan');
    state.discoveredApps = data.apps || [];
    renderScanResults();
  });
  $('#btnCloseScanDialog').addEventListener('click', () => $('#scanDialog').close());
  $('#scanFilter').addEventListener('input', renderScanResults);

  $('#voicePitch').addEventListener('input', (e) => {
    $('#voicePitchVal').textContent = Number(e.target.value).toFixed(2);
  });
  $('#voiceRate').addEventListener('input', (e) => {
    $('#voiceRateVal').textContent = Number(e.target.value).toFixed(2);
  });

  $('#btnBrowserSpeak').addEventListener('click', () => {
    if (!('speechSynthesis' in window)) return showToast('Speech preview not supported in this browser.');
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance($('#voiceTestText').value);
    utter.pitch = Number($('#voicePitch').value) || 1;
    utter.rate = Number($('#voiceRate').value) || 1;
    window.speechSynthesis.speak(utter);
  });
  $('#btnBrowserStop').addEventListener('click', () => window.speechSynthesis && window.speechSynthesis.cancel());

  $('#elevenForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const res = await api('/api/voice/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        voiceId: $('#elevenVoiceId').value,
        modelId: $('#elevenModelId').value,
        apiKey: $('#elevenApiKey').value
      })
    });
    $('#elevenApiKey').value = '';
    $('#elevenStatus').textContent = res.configured
      ? 'ElevenLabs configured locally (.secrets/elevenlabs.json).'
      : 'Saved partial config — add both Voice ID and API key to enable MP3 generation.';
    showToast('Voice config saved locally.');
  });
}

init();
