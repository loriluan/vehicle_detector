const uploadArea   = document.getElementById('upload-area');
const imgInput     = document.getElementById('img-input');
const previewImg   = document.getElementById('preview-img');
const placeholder  = document.getElementById('upload-placeholder');
const detectBtn    = document.getElementById('detect-btn');
const statusMsg    = document.getElementById('status-msg');
const errorMsg     = document.getElementById('error-msg');
const rawMsg       = document.getElementById('raw-msg');
const resultEl     = document.getElementById('result');

let currentB64  = null;
let currentMime = 'image/jpeg';

// ── Upload & Preview ──────────────────────────────────────────

function showPreview(file) {
  currentMime = file.type || 'image/jpeg';
  const reader = new FileReader();
  reader.onload = e => {
    const dataUrl = e.target.result;
    currentB64 = dataUrl.split(',')[1];
    previewImg.src = dataUrl;
    previewImg.classList.remove('hidden');
    placeholder.classList.add('hidden');
    detectBtn.disabled = false;
  };
  reader.readAsDataURL(file);
}

uploadArea.addEventListener('click', () => imgInput.click());
imgInput.addEventListener('change', e => { if (e.target.files[0]) showPreview(e.target.files[0]); });
uploadArea.addEventListener('dragover', e => { e.preventDefault(); uploadArea.classList.add('drag-over'); });
uploadArea.addEventListener('dragleave', () => uploadArea.classList.remove('drag-over'));
uploadArea.addEventListener('drop', e => {
  e.preventDefault();
  uploadArea.classList.remove('drag-over');
  if (e.dataTransfer.files[0]) showPreview(e.dataTransfer.files[0]);
});

// ── Constants ─────────────────────────────────────────────────

const LEVELS = [
  { name: '畅通', max: 5,   desc: '车辆很少，基本不用等' },
  { name: '正常', max: 15,  desc: '车流量适中，正常通行' },
  { name: '繁忙', max: 30,  desc: '车辆较多，交通压力大' },
  { name: '拥堵', max: 999, desc: '车辆非常多，严重拥堵' },
];

function classifyTraffic(count) {
  return LEVELS.find(l => count <= l.max) || LEVELS[LEVELS.length - 1];
}

// ── Render ────────────────────────────────────────────────────

function renderResult(ns, ew) {
  document.getElementById('ns-count').textContent = ns;
  document.getElementById('ew-count').textContent = ew;

  const nsLevel = classifyTraffic(ns);
  const ewLevel = classifyTraffic(ew);
  const total   = ns + ew;

  const rows = [
    ['南北方向交通等级', `<span class="badge-level level-${nsLevel.name}">${nsLevel.name}</span> ${nsLevel.desc}`],
    ['东西方向交通等级', `<span class="badge-level level-${ewLevel.name}">${ewLevel.name}</span> ${ewLevel.desc}`],
    ['合计车辆数', `${total} 辆`],
    ['南北占比', total > 0 ? `${(ns / total * 100).toFixed(1)}%` : '—'],
    ['东西占比', total > 0 ? `${(ew / total * 100).toFixed(1)}%` : '—'],
  ];
  document.getElementById('analysis-rows').innerHTML = rows.map(([l, v]) =>
    `<div class="analysis-row">
       <span class="analysis-label">${l}</span>
       <span class="analysis-value">${v}</span>
     </div>`
  ).join('');

  const maxCount = Math.max(ns, ew, 1);
  const nsPct = (ns / maxCount * 100).toFixed(1);
  const ewPct = (ew / maxCount * 100).toFixed(1);
  document.getElementById('bar-chart').innerHTML = `
    <div class="bar-row">
      <div class="bar-label">南北方向（${ns} 辆）</div>
      <div class="bar-track">
        <div class="bar-fill ns" style="width:${nsPct}%">${ns} 辆</div>
      </div>
    </div>
    <div class="bar-row">
      <div class="bar-label">东西方向（${ew} 辆）</div>
      <div class="bar-track">
        <div class="bar-fill ew" style="width:${ewPct}%">${ew} 辆</div>
      </div>
    </div>`;

  let conclusion;
  if (ns > ew) {
    conclusion = `南北方向车辆较多（${ns} 辆），是当前主要拥堵方向，建议优先延长南北绿灯时间。`;
  } else if (ew > ns) {
    conclusion = `东西方向车辆较多（${ew} 辆），是当前主要拥堵方向，建议优先延长东西绿灯时间。`;
  } else if (total === 0) {
    conclusion = '当前路口几乎无车，交通畅通。';
  } else {
    conclusion = `南北与东西方向车辆数相近（各 ${ns} 辆），两方向绿灯时间可均等分配。`;
  }
  document.getElementById('conclusion').textContent = conclusion;

  resultEl.classList.remove('hidden');
  resultEl.scrollIntoView({ behavior: 'smooth' });
  startTrafficLight(ns, ew);
}

// ── Traffic-light simulation ──────────────────────────────────

const CYCLE    = 90;   // total cycle seconds
const YELLOW   = 3;    // yellow phase seconds
const MIN_GREEN = 15;  // minimum green per direction

let tlTimer = null;

function calcGreenTimes(ns, ew) {
  const total = ns + ew;
  const available = CYCLE - YELLOW * 2;
  if (total === 0) return [available / 2, available / 2];
  let nsG = Math.round(available * ns / total);
  let ewG = available - nsG;
  nsG = Math.max(nsG, MIN_GREEN);
  ewG = Math.max(ewG, MIN_GREEN);
  // re-clamp so sum stays correct
  const over = (nsG + ewG) - available;
  if (over > 0) {
    if (nsG > ewG) nsG -= over; else ewG -= over;
  }
  return [nsG, ewG];
}

function setLight(dir, phase) {
  ['red','yellow','green'].forEach(c => {
    document.getElementById(`tl-${dir}-${c}`).classList.remove('active');
  });
  document.getElementById(`tl-${dir}-${phase}`).classList.add('active');
}

function startTrafficLight(ns, ew) {
  if (tlTimer) clearInterval(tlTimer);

  const [nsG, ewG] = calcGreenTimes(ns, ew);
  document.getElementById('tl-ns-sec').textContent = nsG;
  document.getElementById('tl-ew-sec').textContent = ewG;

  // Phase order for each direction:
  // NS: green(nsG) → yellow(YELLOW) → red(ewG+YELLOW) → repeat
  // EW: red(nsG+YELLOW) → green(ewG) → yellow(YELLOW) → repeat
  const phases = [
    { ns: 'green',  nsT: nsG,    ew: 'red',    ewT: nsG    },
    { ns: 'yellow', nsT: YELLOW, ew: 'red',    ewT: YELLOW },
    { ns: 'red',    nsT: ewG,    ew: 'green',  ewT: ewG    },
    { ns: 'red',    nsT: YELLOW, ew: 'yellow', ewT: YELLOW },
  ];

  let phaseIdx = 0;
  let remaining = phases[0].nsT;

  function applyPhase() {
    const p = phases[phaseIdx];
    setLight('ns', p.ns);
    setLight('ew', p.ew);
    const phaseNames = { green:'绿灯', yellow:'黄灯', red:'红灯' };
    document.getElementById('tl-ns-phase').textContent = phaseNames[p.ns];
    document.getElementById('tl-ew-phase').textContent = phaseNames[p.ew];
  }

  applyPhase();

  tlTimer = setInterval(() => {
    document.getElementById('tl-ns-count').textContent = remaining;
    document.getElementById('tl-ew-count').textContent = remaining;
    remaining--;
    if (remaining < 0) {
      phaseIdx = (phaseIdx + 1) % phases.length;
      remaining = phases[phaseIdx].nsT - 1;
      applyPhase();
    }
  }, 1000);
}

// ── Detect ────────────────────────────────────────────────────

detectBtn.addEventListener('click', async () => {
  if (!currentB64) return;
  const model = document.getElementById('vl-model').value;

  statusMsg.textContent = 'AI 识别中，请稍候...';
  statusMsg.classList.remove('hidden');
  errorMsg.classList.add('hidden');
  rawMsg.classList.add('hidden');
  detectBtn.disabled = true;

  try {
    const res = await fetch('/api/detect-vehicles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: currentB64, mime: currentMime, model }),
    });
    const data = await res.json();
    statusMsg.classList.add('hidden');

    if (data.ok) {
      rawMsg.textContent = `AI 原始返回：${data.raw}`;
      rawMsg.classList.remove('hidden');
      renderResult(data.ns, data.ew);
    } else {
      errorMsg.textContent = `识别失败：${data.error}`;
      errorMsg.classList.remove('hidden');
      if (data.raw) {
        rawMsg.textContent = `AI 原始返回：${data.raw}`;
        rawMsg.classList.remove('hidden');
      }
    }
  } catch (e) {
    statusMsg.classList.add('hidden');
    errorMsg.textContent = `请求失败：${e.message}`;
    errorMsg.classList.remove('hidden');
  } finally {
    detectBtn.disabled = false;
  }
});
