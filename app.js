const POLLINATIONS_ENDPOINT = 'https://gen.pollinations.ai/v1/chat/completions';
const POLLINATIONS_MODELS = [
  'openai/gpt-6-luna',
  'deepseek/deepseek-v4.1-flash',
  'z-ai/glm-5.3-flash',
  'openai/gpt-5.4-nano'
];
const HISTORY_KEY = 'voicecraft_sessions_v1';
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

const PROMPTS = {
  en: {
    singing: [
      'Hold a steady A4 (440 Hz) on “Ahhh” for 6 seconds, keeping your breath relaxed.',
      'Sing a slow 5-note ascending and descending scale (C4–D4–E4–F4–G4–F4–E4–D4–C4) on “La”.',
      'Sing the first two lines of your favorite chorus slowly and focus on landing cleanly on each vowel.'
    ],
    speaking: [
      'Introduce yourself and explain what excites you most about your current project in 20 seconds.',
      'Pitch a simple everyday object (like a coffee mug) as if it were the most innovative product of the year.',
      'Explain a complex topic you know well so a 10-year-old could understand it clearly.'
    ],
    pronunciation: [
      '“She sells seashells by the seashore; the shells she sells are surely seashells.”',
      '“Red lorry, yellow lorry, red lorry, yellow lorry — clear consonants, steady rhythm.”',
      '“Thirty-three thousand feathers on a thrush’s throat.”'
    ]
  },
  pt: {
    singing: [
      'Sustente um Lá 4 (A4 · 440 Hz) em “Ahhh” por 6 segundos com respiração relaxada.',
      'Cante uma escala lenta de 5 notas subindo e descendo (Dó–Ré–Mi–Fá–Sol–Fá–Mi–Ré–Dó) em “Lá”.',
      'Cante o primeiro trecho do seu refrão favorito devagar, buscando precisão em cada nota.'
    ],
    speaking: [
      'Apresente-se e explique em 20 segundos o que mais te empolga no seu projeto atual.',
      'Faça um pitch criativo de um objeto simples (como uma caneca) como se fosse uma grande invenção.',
      'Explique um assunto técnico que você domina de forma simples para alguém de 10 anos.'
    ],
    pronunciation: [
      '“O rato roeu a roupa do rei de Roma e a rainha com raiva resolveu remendar.”',
      '“Três pratos de trigo para três tigres tristes — articule bem cada sílaba.”',
      '“Num ninho de mafagafos há sete mafagafinhos.”'
    ]
  }
};

const I18N = {
  en: {
    subtitle: 'Real-time vocal & speech coach',
    authDisconnected: 'Connect your Pollinations account at the top right for AI coaching feedback.',
    authConnected: 'Pollinations connected — press Start Practice and sing or speak!',
    modeSinging: 'Singing & Pitch',
    modeSpeaking: 'Public Speaking',
    modePronunciation: 'Pronunciation',
    nextPrompt: 'Next',
    refTone: 'Reference Tone:',
    startPractice: 'Start Practice',
    stopPractice: 'Stop Practice',
    getFeedback: 'Get AI Feedback',
    coachHeading: 'AI Coach Feedback',
    historyHeading: 'Recent Sessions',
    analyzing: 'Listening to your session metrics & preparing coaching feedback...',
    needConnect: 'Click "Connect" at the top right first so VoiceCraft can use your Pollinations balance.',
    emptyHistory: 'No sessions saved yet.',
    emptyFeedback: 'Record a short 5–20 second take, then click “Get AI Feedback” for pitch, pacing, and delivery coaching.'
  },
  pt: {
    subtitle: 'Treinador vocal e de oratória em tempo real',
    authDisconnected: 'Conecte sua conta Pollinations no canto superior direito para receber feedback da IA.',
    authConnected: 'Pollinations conectado — clique em Iniciar Prática e cante ou fale!',
    modeSinging: 'Canto & Afinação',
    modeSpeaking: 'Oratória',
    modePronunciation: 'Dicção & Pronúncia',
    nextPrompt: 'Próximo',
    refTone: 'Nota de Referência:',
    startPractice: 'Iniciar Prática',
    stopPractice: 'Parar Prática',
    getFeedback: 'Receber Feedback IA',
    coachHeading: 'Feedback do Coach IA',
    historyHeading: 'Sessões Recentes',
    analyzing: 'Analisando suas métricas de voz e preparando o feedback...',
    needConnect: 'Clique em "Connect" no canto superior direito primeiro para usar seu saldo Pollinations.',
    emptyHistory: 'Nenhuma sessão salva ainda.',
    emptyFeedback: 'Grave um trecho de 5 a 20 segundos e clique em “Receber Feedback IA” para dicas de afinação, ritmo e dicção.'
  }
};

let currentLang = (navigator.language || '').toLowerCase().startsWith('pt') ? 'pt' : 'en';
let activeMode = 'singing';
let activeModel = POLLINATIONS_MODELS[0];
let promptIndex = 0;

let isRecording = false;
let audioCtx = null;
let analyser = null;
let mediaStream = null;
let rafId = null;
let timerId = null;
let startTime = 0;
let recognition = null;

let detectedPitches = [];
let lastSessionMetrics = null;

const polliConnectEl = document.getElementById('polli-connect-btn');
const authBannerEl = document.getElementById('auth-banner');
const authBannerTextEl = document.getElementById('auth-banner-text');
const promptEl = document.getElementById('practice-prompt');
const toneBarEl = document.getElementById('tone-bar');
const canvasEl = document.getElementById('wave-canvas');
const ctx = canvasEl.getContext('2d');
const hudPrimaryVal = document.getElementById('hud-primary-val');
const hudSecondaryVal = document.getElementById('hud-secondary-val');
const hudTimerVal = document.getElementById('hud-timer-val');
const transcriptEl = document.getElementById('transcript-input');
const recordBtn = document.getElementById('record-btn');
const recordBtnLabel = document.getElementById('record-btn-label');
const analyzeBtn = document.getElementById('analyze-btn');
const feedbackBodyEl = document.getElementById('feedback-body');
const metricsSummaryEl = document.getElementById('metrics-summary');
const modelPillEl = document.getElementById('model-pill');
const historyListEl = document.getElementById('history-list');

function getPolliApiKey() {
  return polliConnectEl && typeof polliConnectEl.apiKey === 'string' && polliConnectEl.apiKey.trim()
    ? polliConnectEl.apiKey.trim()
    : null;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function renderMarkdown(targetEl, text) {
  const lines = String(text || '').split('\n');
  const out = [];
  let inList = false;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      if (inList) { out.push('</ul>'); inList = false; }
      continue;
    }
    const fmt = (s) => escapeHtml(s).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    const bullet = line.match(/^[-*•]\s+(.*)$/);
    if (bullet) {
      if (!inList) { out.push('<ul>'); inList = true; }
      out.push(`<li>${fmt(bullet[1])}</li>`);
    } else {
      if (inList) { out.push('</ul>'); inList = false; }
      out.push(`<p>${fmt(line)}</p>`);
    }
  }
  if (inList) out.push('</ul>');
  targetEl.innerHTML = out.join('');
}

function updateAuthUI() {
  const connected = Boolean(getPolliApiKey());
  authBannerEl.classList.toggle('connected', connected);
  authBannerEl.classList.toggle('disconnected', !connected);
  authBannerTextEl.textContent = connected
    ? I18N[currentLang].authConnected
    : I18N[currentLang].authDisconnected;
}

function updatePrompt() {
  const list = PROMPTS[currentLang][activeMode];
  promptEl.textContent = list[promptIndex % list.length];
  toneBarEl.classList.toggle('hidden', activeMode !== 'singing');
}

function applyLanguage() {
  const t = I18N[currentLang];
  document.documentElement.lang = currentLang === 'pt' ? 'pt-BR' : 'en';
  document.getElementById('subtitle').textContent = t.subtitle;
  document.getElementById('lang-btn').textContent = currentLang === 'en' ? '🇺🇸 EN' : '🇧🇷 PT';
  document.getElementById('coach-heading').textContent = t.coachHeading;
  document.getElementById('history-heading').textContent = t.historyHeading;
  recordBtnLabel.textContent = isRecording ? t.stopPractice : t.startPractice;
  if (feedbackBodyEl.classList.contains('empty')) {
    feedbackBodyEl.textContent = t.emptyFeedback;
  }
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const k = el.getAttribute('data-i18n');
    if (k && t[k]) el.textContent = t[k];
  });
  updateAuthUI();
  updatePrompt();
  renderHistory();
}

// Autocorrelation pitch detector (Hz)
function detectPitch(buf, sampleRate) {
  let rms = 0;
  for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / buf.length);
  if (rms < 0.015) return -1;

  const size = buf.length;
  let bestOffset = -1;
  let bestCorr = 0;
  const minOffset = Math.floor(sampleRate / 900); // ~900 Hz
  const maxOffset = Math.floor(sampleRate / 70);  // ~70 Hz

  for (let offset = minOffset; offset <= Math.min(maxOffset, size - 1); offset++) {
    let corr = 0;
    for (let i = 0; i < size - offset; i++) {
      corr += buf[i] * buf[i + offset];
    }
    if (corr > bestCorr) {
      bestCorr = corr;
      bestOffset = offset;
    }
  }
  return bestOffset > 0 ? sampleRate / bestOffset : -1;
}

function freqToNote(freq) {
  const midi = Math.round(12 * Math.log2(freq / 440) + 69);
  const noteName = NOTE_NAMES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  const exactFreq = 440 * Math.pow(2, (midi - 69) / 12);
  const cents = Math.round(1200 * Math.log2(freq / exactFreq));
  return { label: `${noteName}${octave}`, cents, freq: Math.round(freq) };
}

function playReferenceTone(freq, btnEl) {
  const ctxTone = new (window.AudioContext || window.webkitAudioContext)();
  const osc = ctxTone.createOscillator();
  const gain = ctxTone.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.001, ctxTone.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.22, ctxTone.currentTime + 0.06);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctxTone.currentTime + 1.3);
  osc.connect(gain);
  gain.connect(ctxTone.destination);
  osc.start();
  osc.stop(ctxTone.currentTime + 1.35);
  btnEl.classList.add('playing');
  window.setTimeout(() => {
    btnEl.classList.remove('playing');
    void ctxTone.close();
  }, 1350);
}

function drawLoop() {
  if (!isRecording || !analyser) return;
  const data = new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(data);

  ctx.fillStyle = '#020617';
  ctx.fillRect(0, 0, canvasEl.width, canvasEl.height);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#38bdf8';
  ctx.beginPath();

  const slice = canvasEl.width / data.length;
  for (let i = 0; i < data.length; i++) {
    const x = i * slice;
    const y = (data[i] * 0.45 + 0.5) * canvasEl.height;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  const freq = detectPitch(data, audioCtx.sampleRate);
  if (freq > 70 && freq < 900) {
    const note = freqToNote(freq);
    hudPrimaryVal.textContent = note.label;
    hudSecondaryVal.textContent = `${note.cents >= 0 ? '+' : ''}${note.cents}¢`;
    detectedPitches.push(note);
  }

  rafId = requestAnimationFrame(drawLoop);
}

async function startPractice() {
  if (!navigator.mediaDevices?.getUserMedia) {
    alert('Microphone access is not supported in this browser.');
    return;
  }
  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    alert('Please allow microphone access to practise.');
    return;
  }

  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const source = audioCtx.createMediaStreamSource(mediaStream);
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 2048;
  source.connect(analyser);

  detectedPitches = [];
  startTime = Date.now();
  isRecording = true;
  recordBtn.classList.add('recording');
  recordBtnLabel.textContent = I18N[currentLang].stopPractice;
  analyzeBtn.disabled = true;
  if (activeMode !== 'singing') transcriptEl.value = '';

  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SpeechRec) {
    recognition = new SpeechRec();
    recognition.lang = currentLang === 'pt' ? 'pt-BR' : 'en-US';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      let full = '';
      for (let i = 0; i < event.results.length; i++) {
        full += event.results[i][0].transcript + ' ';
      }
      transcriptEl.value = full.trim();
    };
    try { recognition.start(); } catch { /* ignore */ }
  }

  timerId = window.setInterval(() => {
    const secs = Math.floor((Date.now() - startTime) / 1000);
    const m = String(Math.floor(secs / 60)).padStart(2, '0');
    const s = String(secs % 60).padStart(2, '0');
    hudTimerVal.textContent = `${m}:${s}`;
  }, 250);

  drawLoop();
}

function stopPractice() {
  isRecording = false;
  if (rafId) cancelAnimationFrame(rafId);
  if (timerId) clearInterval(timerId);
  if (recognition) {
    try { recognition.stop(); } catch { /* ignore */ }
    recognition = null;
  }
  if (mediaStream) {
    mediaStream.getTracks().forEach((t) => t.stop());
    mediaStream = null;
  }
  if (audioCtx) {
    void audioCtx.close();
    audioCtx = null;
  }

  const durationSec = Math.max(1, Math.round((Date.now() - startTime) / 1000));
  const words = transcriptEl.value.trim() ? transcriptEl.value.trim().split(/\s+/).length : 0;
  const wpm = Math.round((words / durationSec) * 60);
  const fillerRegex = /\b(um+|uh+|like|you know|tipo|né|assim|éh|hã)\b/gi;
  const fillers = (transcriptEl.value.match(fillerRegex) || []).length;

  let avgCents = 0;
  let inTunePct = 0;
  let topNotes = [];
  if (detectedPitches.length > 0) {
    const absSum = detectedPitches.reduce((acc, p) => acc + Math.abs(p.cents), 0);
    avgCents = Math.round(absSum / detectedPitches.length);
    const inTune = detectedPitches.filter((p) => Math.abs(p.cents) <= 20).length;
    inTunePct = Math.round((inTune / detectedPitches.length) * 100);
    const counts = {};
    for (const p of detectedPitches) counts[p.label] = (counts[p.label] || 0) + 1;
    topNotes = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([note]) => note);
  }

  lastSessionMetrics = {
    mode: activeMode,
    durationSec,
    words,
    wpm,
    fillers,
    pitchSamples: detectedPitches.length,
    avgCents,
    inTunePct,
    topNotes
  };

  recordBtn.classList.remove('recording');
  recordBtnLabel.textContent = I18N[currentLang].startPractice;
  analyzeBtn.disabled = false;
  renderMetricsBadges(lastSessionMetrics);
}

function renderMetricsBadges(m) {
  metricsSummaryEl.innerHTML = '';
  const badges = [`⏱️ ${m.durationSec}s`];
  if (m.mode === 'singing') {
    badges.push(`🎯 ${m.inTunePct}% in-tune (±20¢)`);
    badges.push(`🎵 Avg offset: ${m.avgCents}¢`);
    if (m.topNotes.length) badges.push(`🎹 Notes: ${m.topNotes.join(', ')}`);
  } else {
    badges.push(`🗣️ ${m.wpm} WPM`);
    badges.push(`📝 ${m.words} words`);
    badges.push(`⚡ Fillers: ${m.fillers}`);
  }
  for (const text of badges) {
    const span = document.createElement('span');
    span.className = 'metric-badge';
    span.textContent = text;
    metricsSummaryEl.appendChild(span);
  }
  metricsSummaryEl.classList.remove('hidden');
}

async function callPollinations(messages) {
  const apiKey = getPolliApiKey();
  if (!apiKey) throw new Error(I18N[currentLang].needConnect);

  let lastError = 'Pollinations request failed.';
  const candidates = [activeModel, ...POLLINATIONS_MODELS.filter((m) => m !== activeModel)];

  for (const model of candidates) {
    const res = await fetch(POLLINATIONS_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({ model, max_tokens: 420, messages })
    });
    if (res.ok) {
      const data = await res.json();
      const content = data?.choices?.[0]?.message?.content?.trim();
      if (content) {
        activeModel = model;
        modelPillEl.textContent = activeModel;
        return content;
      }
    }
    let errMsg = `HTTP ${res.status}`;
    try {
      const j = await res.json();
      if (j?.error?.message) errMsg = j.error.message;
    } catch { /* keep HTTP status */ }
    lastError = errMsg;
    if (![402, 403, 500, 502, 503].includes(res.status) && !/balance|model/i.test(errMsg)) {
      throw new Error(errMsg);
    }
  }
  throw new Error(lastError);
}

function saveHistory(entry) {
  try {
    const list = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    list.unshift(entry);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 10)));
  } catch { /* ignore */ }
}

function renderHistory() {
  historyListEl.innerHTML = '';
  let list = [];
  try { list = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); } catch { list = []; }
  if (!list.length) {
    const p = document.createElement('p');
    p.className = 'footer-note';
    p.textContent = I18N[currentLang].emptyHistory;
    historyListEl.appendChild(p);
    return;
  }
  for (const item of list) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'history-item';
    const small = document.createElement('small');
    small.textContent = `${item.mode.toUpperCase()} · ${new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    const p = document.createElement('p');
    p.textContent = item.feedback;
    btn.appendChild(small);
    btn.appendChild(p);
    btn.addEventListener('click', () => {
      feedbackBodyEl.classList.remove('empty', 'error');
      renderMarkdown(feedbackBodyEl, item.feedback);
      if (item.metrics) renderMetricsBadges(item.metrics);
    });
    historyListEl.appendChild(btn);
  }
}

async function requestFeedback() {
  const m = lastSessionMetrics || { mode: activeMode, durationSec: 0, words: 0, wpm: 0, fillers: 0, inTunePct: 0, avgCents: 0, topNotes: [] };
  feedbackBodyEl.classList.remove('empty', 'error');
  feedbackBodyEl.textContent = I18N[currentLang].analyzing;

  const langRule = currentLang === 'pt' ? 'Respond in Brazilian Portuguese.' : 'Respond in clear, encouraging English.';
  const userMsg = [
    `You are an expert vocal and public speaking coach.`,
    `Practice mode: ${m.mode}`,
    `Target prompt: "${promptEl.textContent}"`,
    `Measured telemetry: duration ${m.durationSec}s, words=${m.words}, WPM=${m.wpm}, fillers=${m.fillers}, inTunePct=${m.inTunePct}%, avgPitchOffset=${m.avgCents} cents, topNotes=[${(m.topNotes || []).join(', ')}].`,
    `Captured transcript: "${transcriptEl.value.trim() || '(no speech transcript captured)'}"`,
    `Give concise, structured coaching feedback with:`,
    `- **What went well** (1 bullet)`,
    `- **What to improve** (2 specific bullets based on the metrics/transcript)`,
    `- **Next 30-second drill** (1 actionable exercise)`,
    langRule
  ].join('\n');

  try {
    const reply = await callPollinations([{ role: 'user', content: userMsg }]);
    renderMarkdown(feedbackBodyEl, reply);
    saveHistory({ mode: m.mode, metrics: m, feedback: reply, createdAt: new Date().toISOString() });
    renderHistory();
  } catch (err) {
    feedbackBodyEl.classList.add('error');
    feedbackBodyEl.textContent = err instanceof Error ? err.message : String(err);
  }
}

// Event bindings
recordBtn.addEventListener('click', () => {
  if (isRecording) stopPractice();
  else void startPractice();
});

analyzeBtn.addEventListener('click', () => void requestFeedback());

transcriptEl.addEventListener('input', () => {
  if (transcriptEl.value.trim().length > 0) analyzeBtn.disabled = false;
});

document.querySelectorAll('.mode-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.mode-tab').forEach((t) => t.classList.remove('active'));
    tab.classList.add('active');
    activeMode = tab.getAttribute('data-mode') || 'singing';
    promptIndex = 0;
    updatePrompt();
  });
});

document.getElementById('next-prompt-btn').addEventListener('click', () => {
  promptIndex++;
  updatePrompt();
});

document.querySelectorAll('.tone-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    playReferenceTone(Number(btn.getAttribute('data-freq')), btn);
  });
});

document.getElementById('lang-btn').addEventListener('click', () => {
  currentLang = currentLang === 'en' ? 'pt' : 'en';
  applyLanguage();
});

document.getElementById('clear-history-btn').addEventListener('click', () => {
  localStorage.removeItem(HISTORY_KEY);
  renderHistory();
});

if (polliConnectEl) {
  polliConnectEl.addEventListener('change', updateAuthUI);
  window.setTimeout(updateAuthUI, 400);
}

applyLanguage();
