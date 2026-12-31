/* StriderPlan — 100% Client-Side Race & Training Planner (Vanilla ES6+) */
(() => {
  'use strict';

  const STORAGE_KEY = 'striderplan_state_v1';
  const AI_KEY = 'striderplan_ai_v1';
  const KM_TO_MI = 0.621371;
  const M_TO_FT = 3.28084;
  const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const RACE_PRESETS = [
    { label: '5K', km: 5 },
    { label: '10K', km: 10 },
    { label: '15K', km: 15 },
    { label: 'Half Marathon', km: 21.1 },
    { label: 'Marathon', km: 42.2 },
    { label: '50K Ultra', km: 50 }
  ];

  // Safe localStorage helpers
  function safeGet(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function safeSet(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch {
      return false;
    }
  }

  function uid() {
    return 'id_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  }

  function formatDuration(totalSec) {
    if (!Number.isFinite(totalSec) || totalSec <= 0) return '0:00:00';
    const s = Math.round(totalSec);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }

  function formatPace(secPerUnit) {
    if (!Number.isFinite(secPerUnit) || secPerUnit <= 0) return '—';
    const s = Math.round(secPerUnit);
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${String(sec).padStart(2, '0')}`;
  }

  function parseTimeToSec(str) {
    if (!str || typeof str !== 'string') return 0;
    const parts = str.trim().split(':').map(Number);
    if (parts.some((n) => !Number.isFinite(n) || n < 0)) return 0;
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 1) return parts[0] * 60;
    return 0;
  }

  function addDays(isoDate, days) {
    const d = new Date(isoDate + 'T00:00:00');
    d.setDate(d.getDate() + days);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function formatShortDate(iso) {
    if (!iso) return '';
    const d = new Date(iso + 'T00:00:00');
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function wkClass(type) {
    const t = String(type || '').toLowerCase();
    if (t.includes('easy')) return 'wk-easy';
    if (t.includes('tempo')) return 'wk-tempo';
    if (t.includes('interval')) return 'wk-intervals';
    if (t.includes('stride')) return 'wk-strides';
    if (t.includes('long')) return 'wk-long';
    if (t.includes('cross')) return 'wk-cross';
    return 'wk-rest';
  }

  // Build George's default 10-week plan leading up to Sunday, March 14, 2027
  function createSampleState() {
    const raceId = 'race_hm_2027';
    const startMonday = '2027-01-04';
    const weeklySpecs = [
      { phase: 'Re-entry', days: [
        { type: 'Easy Run', km: 5, pace: '6:20–6:45', desc: 'Easy aerobic run; relaxed shoulders' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Mobility or full rest' },
        { type: 'Cross-Training', km: 0, pace: '', desc: 'Optional light walk / core' },
        { type: 'Easy Run', km: 6, pace: '6:20–6:45', desc: 'Steady relaxed effort' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Rest before weekend' },
        { type: 'Long Run', km: 10, pace: '6:20–6:45', desc: 'First 10K back; even effort' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Active recovery walk' }
      ]},
      { phase: 'Base Build', days: [
        { type: 'Easy Run', km: 6, pace: '6:15–6:45', desc: 'Comfortable aerobic jog' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Full rest / stretching' },
        { type: 'Strides', km: 6, pace: '6:15–6:45', desc: '6 km easy + 4×20s smooth strides' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Recovery day' },
        { type: 'Easy Run', km: 4, pace: '6:30–7:00', desc: 'Optional 4th shakeout if fresh' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Hydrate well for Sunday' },
        { type: 'Long Run', km: 12, pace: '6:15–6:45', desc: 'Smooth endurance build' }
      ]},
      { phase: 'Building Up', days: [
        { type: 'Easy Run', km: 6, pace: '6:15–6:45', desc: 'Relaxed base miles' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Full rest' },
        { type: 'Cross-Training', km: 0, pace: '', desc: 'Light strength / core work' },
        { type: 'Tempo Run', km: 8, pace: '5:45–6:05', desc: '2 km easy, 4 km steady rolling hills, 2 km easy' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Full rest' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Pre-long run prep' },
        { type: 'Long Run', km: 14, pace: '6:15–6:45', desc: 'New single-run PR past 11.19 km' }
      ]},
      { phase: 'Cutback', days: [
        { type: 'Easy Run', km: 5, pace: '6:30–7:00', desc: 'Recovery mileage' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Full rest' },
        { type: 'Cross-Training', km: 0, pace: '', desc: 'Easy walk / mobility' },
        { type: 'Tempo Run', km: 6, pace: '5:25–5:40', desc: '1.5 km WU, 3 km tempo @ 5:30/km, 1.5 km CD' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Full rest' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Full rest' },
        { type: 'Long Run', km: 11, pace: '6:15–6:45', desc: 'Cutback run to absorb load' }
      ]},
      { phase: 'Endurance Push', days: [
        { type: 'Easy Run', km: 6, pace: '6:15–6:45', desc: 'Smooth easy aerobic miles' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Full rest' },
        { type: 'Tempo Run', km: 9, pace: '5:40–5:50', desc: '2 km easy, 4 km steady, 3 km easy' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Full rest' },
        { type: 'Easy Run', km: 4, pace: '6:30–7:00', desc: 'Optional recovery shakeout' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Early sleep' },
        { type: 'Long Run', km: 16, pace: '6:15–6:45', desc: 'Test 25–30 g carbs at 45 min + electrolytes' }
      ]},
      { phase: 'Strength & Pace', days: [
        { type: 'Easy Run', km: 7, pace: '6:15–6:45', desc: 'Easy effort, leg recovery' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Full rest' },
        { type: 'Cross-Training', km: 0, pace: '', desc: 'Light strength / mobility' },
        { type: 'Tempo Run', km: 9, pace: '5:50–6:05', desc: '2 km easy, 5 km @ goal HM pace, 2 km easy' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Full rest' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Carb-rich dinner' },
        { type: 'Long Run', km: 17, pace: '6:15–6:40', desc: 'Race-start morning; fuel at 40 & 80 min' }
      ]},
      { phase: 'Cutback', days: [
        { type: 'Easy Run', km: 6, pace: '6:30–7:00', desc: 'Recovery mileage' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Full rest' },
        { type: 'Cross-Training', km: 0, pace: '', desc: 'Easy walk / stretching' },
        { type: 'Strides', km: 7, pace: '6:15–6:45', desc: '7 km easy + 4×20s smooth strides' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Full rest' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Full rest' },
        { type: 'Long Run', km: 12, pace: '6:15–6:45', desc: 'Moderate cutback long run' }
      ]},
      { phase: 'Peak Week', days: [
        { type: 'Easy Run', km: 8, pace: '6:15–6:45', desc: 'Solid aerobic volume' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Full rest' },
        { type: 'Cross-Training', km: 0, pace: '', desc: 'Light core / mobility' },
        { type: 'Intervals', km: 10, pace: '5:50–6:05', desc: '2 km easy, 6 km @ goal HM pace, 2 km CD' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Full rest' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Full dress rehearsal prep' },
        { type: 'Long Run', km: 18, pace: '6:15–6:35', desc: 'Peak dress rehearsal: race shoes & full fuel plan' }
      ]},
      { phase: 'Taper 1', days: [
        { type: 'Easy Run', km: 6, pace: '6:20–6:45', desc: 'Easy aerobic; begin reducing fatigue' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Full rest' },
        { type: 'Cross-Training', km: 0, pace: '', desc: 'Gentle mobility' },
        { type: 'Tempo Run', km: 6, pace: '5:50–6:05', desc: '1.5 km easy, 3 km @ HM pace, 1.5 km easy' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Full rest' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Full rest' },
        { type: 'Long Run', km: 12, pace: '6:15–6:45', desc: 'Final double-digit run; finish energized' }
      ]},
      { phase: 'Race Week', days: [
        { type: 'Easy Run', km: 4, pace: '6:25–6:50', desc: 'Short crisp shakeout' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Full rest' },
        { type: 'Strides', km: 3, pace: '6:25–6:50', desc: '3 km easy + 3×20s strides' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Hydrate & rest legs' },
        { type: 'Easy Run', km: 2.5, pace: '6:40–7:10', desc: 'Optional 2–3 km shakeout or rest' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Carb-load, lay out race gear' },
        { type: 'Long Run', km: 21.1, pace: '5:50–6:05', desc: 'RACE DAY — Half Marathon! Start controlled @ 6:10' }
      ]}
    ];

    const workouts = [];
    weeklySpecs.forEach((wk, wIdx) => {
      wk.days.forEach((daySpec, dIdx) => {
        const date = addDays(startMonday, wIdx * 7 + dIdx);
        workouts.push({
          id: `wk_${wIdx + 1}_${dIdx}`,
          raceId,
          week: wIdx + 1,
          phase: wk.phase,
          dayIndex: dIdx,
          date,
          type: daySpec.type,
          plannedKm: daySpec.km,
          targetPace: daySpec.pace,
          desc: daySpec.desc,
          status: 'Planned',
          actualKm: null,
          actualTime: '',
          elevM: null,
          hr: null,
          rpe: null,
          notes: ''
        });
      });
    });

    return {
      unit: 'km',
      theme: 'light',
      activeTab: 'overview',
      activeRaceId: raceId,
      splitStrategy: 'even',
      splitInterval: 1,
      baseline: {
        fiveK: '24:12',
        tenK: '56:54',
        longestKm: 11.19,
        totalRuns: 44,
        totalKm: 251.7
      },
      races: [
        {
          id: raceId,
          name: 'Spring Half Marathon',
          date: '2027-03-14',
          distanceKm: 21.1,
          targetTime: '2:05:00',
          elevM: 60,
          terrain: 'Road',
          weather: 'Warm & humid morning',
          notes: 'Start first 5 km around 6:10/km, settle into 5:55–6:00/km through 16 km, negative split if strong.'
        }
      ],
      workouts,
      aiHistory: []
    };
  }

  let state = safeGet(STORAGE_KEY) || createSampleState();
  let aiConfig = safeGet(AI_KEY) || {
    provider: 'gemini',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gemini-3.5-flash-lite',
    apiKey: ''
  };
  if (aiConfig.provider === 'gemini' && aiConfig.model === 'gemini-2.5-flash') {
    aiConfig.model = 'gemini-3.5-flash-lite';
    safeSet(AI_KEY, aiConfig);
  }

  let swapSourceId = null;
  let countdownTimer = null;
  let volumeChart = null;
  let confirmCallback = null;

  function saveState() {
    safeSet(STORAGE_KEY, state);
  }

  function saveAiConfig() {
    safeSet(AI_KEY, aiConfig);
    updateAiStatusDot();
  }

  function activeRace() {
    return state.races.find((r) => r.id === state.activeRaceId) || state.races[0] || null;
  }

  function displayDist(km, decimals = 1) {
    const val = state.unit === 'mi' ? km * KM_TO_MI : km;
    return Number(val || 0).toFixed(decimals);
  }

  function distUnit() {
    return state.unit === 'mi' ? 'mi' : 'km';
  }

  function elevUnit() {
    return state.unit === 'mi' ? 'ft' : 'm';
  }

  function displayElev(m) {
    const val = state.unit === 'mi' ? m * M_TO_FT : m;
    return Math.round(val || 0);
  }

  function showToast(msg, isError = false) {
    const box = document.getElementById('toast-container');
    if (!box) return;
    const el = document.createElement('div');
    el.className = 'toast' + (isError ? ' error' : '');
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.remove(), 3600);
  }

  function openConfirm(title, message, onOk) {
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-msg').textContent = message;
    confirmCallback = onOk;
    document.getElementById('confirm-modal').classList.remove('hidden');
  }

  function refreshIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  function applyTheme() {
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
    } else {
      root.classList.remove('dark');
      root.classList.add('light');
    }
    const btn = document.getElementById('theme-toggle-btn');
    if (btn) {
      btn.innerHTML = `<i data-lucide="${state.theme === 'dark' ? 'sun' : 'moon'}" class="w-4 h-4"></i>`;
    }
    refreshIcons();
  }

  function updateAiStatusDot() {
    const dot = document.getElementById('ai-status-dot');
    if (!dot) return;
    if (aiConfig.apiKey && aiConfig.apiKey.trim().length > 6) {
      dot.className = 'w-2 h-2 rounded-full bg-emerald-500';
      dot.title = 'AI endpoint configured';
    } else {
      dot.className = 'w-2 h-2 rounded-full bg-slate-400';
      dot.title = 'AI key not configured';
    }
  }

  function renderHeader() {
    const sel = document.getElementById('header-race-select');
    if (sel) {
      sel.innerHTML = state.races.map((r) =>
        `<option value="${escapeHtml(r.id)}" ${r.id === state.activeRaceId ? 'selected' : ''}>${escapeHtml(r.name)} (${displayDist(r.distanceKm)} ${distUnit()})</option>`
      ).join('');
    }
    const unitLbl = document.getElementById('unit-label');
    if (unitLbl) unitLbl.textContent = distUnit();
    document.querySelectorAll('.unit-text').forEach((el) => { el.textContent = distUnit(); });
    document.querySelectorAll('.elev-unit-text').forEach((el) => { el.textContent = elevUnit(); });
    updateAiStatusDot();
  }

  function switchTab(tab) {
    state.activeTab = tab;
    saveState();
    document.querySelectorAll('.sp-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.add('hidden'));
    const active = document.getElementById(`tab-${tab}`);
    if (active) active.classList.remove('hidden');
    renderActiveTab();
  }

  function renderActiveTab() {
    if (state.activeTab === 'overview') renderOverview();
    else if (state.activeTab === 'races') renderRacesTab();
    else if (state.activeTab === 'plan') renderPlanTab();
    else if (state.activeTab === 'log') renderLogTab();
    else if (state.activeTab === 'ai') renderAiTab();
    refreshIcons();
  }

  function getRaceWorkouts(raceId) {
    return state.workouts.filter((w) => w.raceId === raceId);
  }

  function startCountdown() {
    if (countdownTimer) clearInterval(countdownTimer);
    const update = () => {
      const r = activeRace();
      const target = document.getElementById('live-countdown');
      if (!r || !target) return;
      const now = Date.now();
      const end = new Date(r.date + 'T05:00:00').getTime();
      const diff = Math.max(0, end - now);
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      target.innerHTML = diff === 0
        ? '<span class="text-teal-500 font-extrabold">Race Day!</span>'
        : `<span class="tabular-nums">${d}d</span> <span class="tabular-nums opacity-80">${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s</span>`;
    };
    update();
    countdownTimer = setInterval(update, 1000);
  }

  /* ---------------- TAB 1: OVERVIEW ---------------- */
  function renderOverview() {
    const el = document.getElementById('tab-overview');
    const r = activeRace();
    if (!r) {
      el.innerHTML = `<div class="sp-surface rounded-2xl p-8 text-center">No race selected. Create one in <strong>Races &amp; Pace</strong>.</div>`;
      return;
    }
    const wks = getRaceWorkouts(r.id);
    const plannedTotal = wks.reduce((sum, w) => sum + (Number(w.plannedKm) || 0), 0);
    const actualTotal = wks.reduce((sum, w) => sum + (Number(w.actualKm) || 0), 0);
    const runDays = wks.filter((w) => w.plannedKm > 0 && w.type !== 'Rest Day');
    const completed = runDays.filter((w) => w.status === 'Completed' || w.status === 'Modified').length;
    const compPct = runDays.length ? Math.round((completed / runDays.length) * 100) : 0;
    const longestActual = wks.reduce((mx, w) => Math.max(mx, Number(w.actualKm) || 0), 0);
    const goalSec = parseTimeToSec(r.targetTime);
    const pacePerKm = r.distanceKm > 0 ? goalSec / r.distanceKm : 0;
    const pacePerMi = r.distanceKm > 0 ? goalSec / (r.distanceKm * KM_TO_MI) : 0;
    const goalPaceStr = state.unit === 'mi' ? `${formatPace(pacePerMi)} /mi` : `${formatPace(pacePerKm)} /km`;

    const upcoming = wks
      .filter((w) => w.type !== 'Rest Day' && w.plannedKm > 0 && w.status === 'Planned')
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 4);

    el.innerHTML = `
      <div class="space-y-5">
        <!-- Hero Banner -->
        <div class="sp-surface rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4" style="background: linear-gradient(135deg, rgba(15,118,110,0.08), rgba(20,184,166,0.03));">
          <div>
            <div class="text-xs font-bold uppercase tracking-wider mb-1" style="color: var(--accent-text);">Active Target Race</div>
            <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight">${escapeHtml(r.name)}</h1>
            <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm mt-2" style="color: var(--text-muted);">
              <span class="flex items-center gap-1.5"><i data-lucide="calendar" class="w-4 h-4"></i> ${escapeHtml(r.date)}</span>
              <span class="flex items-center gap-1.5"><i data-lucide="route" class="w-4 h-4"></i> ${displayDist(r.distanceKm)} ${distUnit()}</span>
              <span class="flex items-center gap-1.5"><i data-lucide="timer" class="w-4 h-4"></i> Goal ${escapeHtml(r.targetTime)} (${goalPaceStr})</span>
              <span class="flex items-center gap-1.5"><i data-lucide="mountain" class="w-4 h-4"></i> +${displayElev(r.elevM)} ${elevUnit()} · ${escapeHtml(r.terrain)}</span>
            </div>
          </div>
          <div class="sp-surface rounded-xl px-5 py-3 text-center md:text-right shrink-0">
            <div class="text-[11px] font-semibold uppercase tracking-wider" style="color: var(--text-muted);">Countdown</div>
            <div id="live-countdown" class="text-xl sm:text-2xl font-extrabold mt-0.5">—</div>
          </div>
        </div>

        <!-- KPI Strip -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div class="sp-surface rounded-xl p-4">
            <div class="text-xs font-medium" style="color: var(--text-muted);">Planned Mileage</div>
            <div class="text-2xl font-extrabold tabular-nums mt-1">${displayDist(plannedTotal)} <span class="text-sm font-semibold opacity-70">${distUnit()}</span></div>
            <div class="text-[11px] mt-1" style="color: var(--text-muted);">${runDays.length} scheduled runs</div>
          </div>
          <div class="sp-surface rounded-xl p-4">
            <div class="text-xs font-medium" style="color: var(--text-muted);">Actual Logged</div>
            <div class="text-2xl font-extrabold tabular-nums mt-1" style="color: var(--accent-text);">${displayDist(actualTotal)} <span class="text-sm font-semibold opacity-70">${distUnit()}</span></div>
            <div class="w-full h-1.5 rounded-full mt-2 overflow-hidden" style="background: var(--surface-alt);">
              <div class="h-full rounded-full" style="background: var(--accent); width: ${plannedTotal ? Math.min(100, (actualTotal / plannedTotal) * 100) : 0}%;"></div>
            </div>
          </div>
          <div class="sp-surface rounded-xl p-4">
            <div class="text-xs font-medium" style="color: var(--text-muted);">Completion Rate</div>
            <div class="text-2xl font-extrabold tabular-nums mt-1">${compPct}%</div>
            <div class="text-[11px] mt-1" style="color: var(--text-muted);">${completed} of ${runDays.length} runs done</div>
          </div>
          <div class="sp-surface rounded-xl p-4">
            <div class="text-xs font-medium" style="color: var(--text-muted);">Longest Run (Block / PR)</div>
            <div class="text-2xl font-extrabold tabular-nums mt-1">${displayDist(Math.max(longestActual, state.baseline.longestKm || 0))} <span class="text-sm font-semibold opacity-70">${distUnit()}</span></div>
            <div class="text-[11px] mt-1" style="color: var(--text-muted);">Baseline PR: ${displayDist(state.baseline.longestKm || 0)} ${distUnit()}</div>
          </div>
        </div>

        <!-- Chart + Upcoming -->
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div class="sp-surface rounded-2xl p-5 lg:col-span-2">
            <div class="flex items-center justify-between mb-3">
              <h2 class="font-bold text-base">Weekly Mileage: Planned vs. Actual</h2>
              <span class="text-xs font-semibold" style="color: var(--text-muted);">Unit: ${distUnit()}</span>
            </div>
            <div class="relative h-72 w-full">
              <canvas id="weekly-volume-chart"></canvas>
            </div>
          </div>

          <div class="sp-surface rounded-2xl p-5 flex flex-col">
            <div class="flex items-center justify-between mb-3">
              <h2 class="font-bold text-base">Next Workouts</h2>
              <button class="text-xs font-semibold hover:underline" style="color: var(--accent-text);" id="ov-open-plan">Open Plan →</button>
            </div>
            <div class="space-y-2.5 flex-1">
              ${upcoming.length ? upcoming.map((w) => `
                <button class="w-full text-left sp-surface-alt rounded-xl p-3 hover:border-teal-500 transition flex items-start justify-between gap-2 ov-wk-btn" data-id="${escapeHtml(w.id)}">
                  <div>
                    <div class="flex items-center gap-2">
                      <span class="text-[11px] font-bold px-2 py-0.5 rounded-full ${wkClass(w.type)}">${escapeHtml(w.type)}</span>
                      <span class="text-[11px]" style="color: var(--text-muted);">Wk ${w.week} · ${formatShortDate(w.date)}</span>
                    </div>
                    <div class="text-xs mt-1.5 line-clamp-1" style="color: var(--text-muted);">${escapeHtml(w.desc)}</div>
                  </div>
                  <div class="text-sm font-bold tabular-nums shrink-0">${displayDist(w.plannedKm)} ${distUnit()}</div>
                </button>
              `).join('') : `<div class="text-sm py-8 text-center" style="color: var(--text-muted);">All workouts logged!</div>`}
            </div>
            <button id="ov-ai-btn" class="sp-btn-primary w-full mt-4 flex items-center justify-center gap-2">
              <i data-lucide="sparkles" class="w-4 h-4"></i> Ask AI Coach
            </button>
          </div>
        </div>
      </div>
    `;

    startCountdown();
    document.getElementById('ov-open-plan')?.addEventListener('click', () => switchTab('plan'));
    document.getElementById('ov-ai-btn')?.addEventListener('click', () => switchTab('ai'));
    el.querySelectorAll('.ov-wk-btn').forEach((b) => b.addEventListener('click', () => openWorkoutModal(b.dataset.id)));
    drawVolumeChart(wks);
  }

  function drawVolumeChart(wks) {
    const canvas = document.getElementById('weekly-volume-chart');
    if (!canvas || !window.Chart) return;
    if (volumeChart) {
      volumeChart.destroy();
      volumeChart = null;
    }
    const maxWeek = wks.reduce((m, w) => Math.max(m, w.week), 1);
    const labels = [];
    const planned = [];
    const actual = [];
    const factor = state.unit === 'mi' ? KM_TO_MI : 1;
    for (let i = 1; i <= maxWeek; i++) {
      const items = wks.filter((w) => w.week === i);
      labels.push(`W${i}`);
      planned.push(Number((items.reduce((s, w) => s + (Number(w.plannedKm) || 0), 0) * factor).toFixed(1)));
      actual.push(Number((items.reduce((s, w) => s + (Number(w.actualKm) || 0), 0) * factor).toFixed(1)));
    }
    const textColor = state.theme === 'dark' ? '#94a3b8' : '#64748b';
    const gridColor = state.theme === 'dark' ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.08)';

    volumeChart = new Chart(canvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: `Planned (${distUnit()})`,
            data: planned,
            backgroundColor: state.theme === 'dark' ? 'rgba(148,163,184,0.32)' : 'rgba(15,118,110,0.22)',
            borderColor: state.theme === 'dark' ? '#94a3b8' : '#0f766e',
            borderWidth: 1,
            borderRadius: 6
          },
          {
            label: `Actual (${distUnit()})`,
            data: actual,
            backgroundColor: '#14b8a6',
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: textColor, font: { family: 'Inter', size: 12 } } }
        },
        scales: {
          x: { ticks: { color: textColor }, grid: { display: false } },
          y: { beginAtZero: true, ticks: { color: textColor }, grid: { color: gridColor } }
        }
      }
    });
  }

  /* ---------------- TAB 2: RACES & PACE ---------------- */
  function renderRacesTab() {
    const el = document.getElementById('tab-races');
    const r = activeRace();
    const goalSec = r ? parseTimeToSec(r.targetTime) : 0;
    const distKm = r ? r.distanceKm : 21.1;
    const paceKm = distKm > 0 ? goalSec / distKm : 0;
    const paceMi = distKm > 0 ? goalSec / (distKm * KM_TO_MI) : 0;
    const speedKmh = goalSec > 0 ? (distKm / (goalSec / 3600)) : 0;
    const speedMph = speedKmh * KM_TO_MI;

    // Build split table rows
    const interval = Number(state.splitInterval) || 1;
    const totalDispDist = state.unit === 'mi' ? distKm * KM_TO_MI : distKm;
    const basePaceSec = state.unit === 'mi' ? paceMi : paceKm;
    const splitRows = [];
    const numSplits = Math.ceil(totalDispDist / interval);
    let cumSec = 0;

    for (let i = 1; i <= numSplits; i++) {
      const startD = (i - 1) * interval;
      const endD = Math.min(totalDispDist, i * interval);
      const segLen = endD - startD;
      const progress = totalDispDist > 0 ? (startD + segLen / 2) / totalDispDist : 0;
      let factor = 1;
      if (state.splitStrategy === 'negative') factor = 1.03 - progress * 0.06; // ~3% slower start, 3% faster finish
      else if (state.splitStrategy === 'positive') factor = 0.97 + progress * 0.06;
      const segPace = basePaceSec * factor;
      const segSec = segPace * segLen;
      cumSec += segSec;
      splitRows.push({
        marker: `${endD.toFixed(endD % 1 === 0 ? 0 : 2)} ${distUnit()}`,
        segPace: formatPace(segPace),
        cumTime: formatDuration(cumSec)
      });
    }

    el.innerHTML = `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <!-- Race List + Create Form -->
        <div class="lg:col-span-5 space-y-4">
          <div class="sp-surface rounded-2xl p-5">
            <h2 class="font-bold text-base mb-3">Your Races</h2>
            <div class="space-y-2.5 mb-4">
              ${state.races.map((race) => `
                <div class="sp-surface-alt rounded-xl p-3 flex items-center justify-between gap-2 ${race.id === state.activeRaceId ? 'ring-2 ring-teal-500' : ''}">
                  <button class="text-left flex-1 race-select-btn" data-id="${escapeHtml(race.id)}">
                    <div class="font-bold text-sm">${escapeHtml(race.name)}</div>
                    <div class="text-xs mt-0.5 tabular-nums" style="color: var(--text-muted);">${escapeHtml(race.date)} · ${displayDist(race.distanceKm)} ${distUnit()} · Goal ${escapeHtml(race.targetTime)}</div>
                  </button>
                  ${state.races.length > 1 ? `<button class="sp-btn-secondary !p-1.5 race-del-btn" data-id="${escapeHtml(race.id)}" title="Delete race"><i data-lucide="trash-2" class="w-3.5 h-3.5" style="color: var(--danger);"></i></button>` : ''}
                </div>
              `).join('')}
            </div>

            <div class="border-t pt-4" style="border-color: var(--border);">
              <h3 class="font-bold text-sm mb-3">Add or Update Custom Race</h3>
              <form id="race-form" class="space-y-3">
                <div>
                  <label class="block text-xs font-semibold mb-1">Race Name</label>
                  <input type="text" id="rc-name" class="sp-input" placeholder="e.g. Bohol 16K Trail Run" required value="${r ? escapeHtml(r.name) : ''}" />
                </div>
                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <label class="block text-xs font-semibold mb-1">Race Date</label>
                    <input type="date" id="rc-date" class="sp-input" required value="${r ? escapeHtml(r.date) : '2027-03-14'}" />
                  </div>
                  <div>
                    <label class="block text-xs font-semibold mb-1">Target Time (h:m:s)</label>
                    <input type="text" id="rc-time" class="sp-input tabular-nums" required placeholder="2:05:00" value="${r ? escapeHtml(r.targetTime) : '2:05:00'}" />
                  </div>
                </div>
                <div>
                  <label class="block text-xs font-semibold mb-1.5">Distance Presets</label>
                  <div class="flex flex-wrap gap-1.5 mb-2">
                    ${RACE_PRESETS.map((p) => `<button type="button" class="sp-btn-secondary !py-1 !px-2 text-xs preset-dist-btn" data-km="${p.km}">${p.label}</button>`).join('')}
                  </div>
                  <div class="grid grid-cols-2 gap-3">
                    <div>
                      <label class="block text-[11px] font-medium mb-1" style="color: var(--text-muted);">Custom Distance</label>
                      <input type="number" step="0.01" min="0.5" id="rc-dist" class="sp-input tabular-nums" required value="${r ? Number(displayDist(r.distanceKm, 2)) : 21.1}" />
                    </div>
                    <div>
                      <label class="block text-[11px] font-medium mb-1" style="color: var(--text-muted);">Input Unit</label>
                      <select id="rc-unit" class="sp-input">
                        <option value="km" ${state.unit === 'km' ? 'selected' : ''}>Kilometers (km)</option>
                        <option value="mi" ${state.unit === 'mi' ? 'selected' : ''}>Miles (mi)</option>
                      </select>
                    </div>
                  </div>
                </div>
                <div class="grid grid-cols-2 gap-3">
                  <div>
                    <label class="block text-xs font-semibold mb-1">Elev Gain (${elevUnit()})</label>
                    <input type="number" step="1" min="0" id="rc-elev" class="sp-input tabular-nums" value="${r ? displayElev(r.elevM) : 0}" />
                  </div>
                  <div>
                    <label class="block text-xs font-semibold mb-1">Terrain</label>
                    <select id="rc-terrain" class="sp-input">
                      ${['Road', 'Trail', 'Hilly', 'Track', 'Mixed'].map((t) => `<option value="${t}" ${r && r.terrain === t ? 'selected' : ''}>${t}</option>`).join('')}
                    </select>
                  </div>
                </div>
                <div>
                  <label class="block text-xs font-semibold mb-1">Expected Weather</label>
                  <input type="text" id="rc-weather" class="sp-input" placeholder="e.g. Warm & humid, 28°C" value="${r ? escapeHtml(r.weather) : ''}" />
                </div>
                <div>
                  <label class="block text-xs font-semibold mb-1">Course Profile &amp; Race Notes</label>
                  <textarea id="rc-notes" rows="2" class="sp-input">${r ? escapeHtml(r.notes) : ''}</textarea>
                </div>
                <div class="flex flex-wrap gap-2 pt-1">
                  <button type="submit" data-mode="update" class="sp-btn-primary flex-1">Update Active Race</button>
                  <button type="submit" data-mode="create" class="sp-btn-secondary flex-1">+ Save as New Race</button>
                </div>
              </form>
            </div>
          </div>
        </div>

        <!-- Auto-Pace Calculator & Split Table -->
        <div class="lg:col-span-7 space-y-4">
          <div class="sp-surface rounded-2xl p-5">
            <h2 class="font-bold text-base mb-3">Auto-Pace Calculator</h2>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
              <div class="sp-surface-alt rounded-xl p-3 text-center">
                <div class="text-[11px] font-medium" style="color: var(--text-muted);">Avg Pace (/km)</div>
                <div class="text-xl font-extrabold tabular-nums mt-0.5" style="color: var(--accent-text);">${formatPace(paceKm)}</div>
              </div>
              <div class="sp-surface-alt rounded-xl p-3 text-center">
                <div class="text-[11px] font-medium" style="color: var(--text-muted);">Avg Pace (/mi)</div>
                <div class="text-xl font-extrabold tabular-nums mt-0.5" style="color: var(--accent-text);">${formatPace(paceMi)}</div>
              </div>
              <div class="sp-surface-alt rounded-xl p-3 text-center">
                <div class="text-[11px] font-medium" style="color: var(--text-muted);">Speed (km/h)</div>
                <div class="text-xl font-extrabold tabular-nums mt-0.5">${speedKmh.toFixed(1)}</div>
              </div>
              <div class="sp-surface-alt rounded-xl p-3 text-center">
                <div class="text-[11px] font-medium" style="color: var(--text-muted);">Speed (mph)</div>
                <div class="text-xl font-extrabold tabular-nums mt-0.5">${speedMph.toFixed(1)}</div>
              </div>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div class="flex items-center gap-2">
                <label class="text-xs font-semibold">Strategy:</label>
                <select id="split-strategy" class="sp-input !w-auto !py-1 !text-xs">
                  <option value="even" ${state.splitStrategy === 'even' ? 'selected' : ''}>Even Split</option>
                  <option value="negative" ${state.splitStrategy === 'negative' ? 'selected' : ''}>Negative Split (fast finish)</option>
                  <option value="positive" ${state.splitStrategy === 'positive' ? 'selected' : ''}>Positive Split (fast start)</option>
                </select>
              </div>
              <div class="flex items-center gap-2">
                <label class="text-xs font-semibold">Interval:</label>
                <select id="split-interval" class="sp-input !w-auto !py-1 !text-xs">
                  <option value="1" ${Number(state.splitInterval) === 1 ? 'selected' : ''}>Every 1 ${distUnit()}</option>
                  <option value="5" ${Number(state.splitInterval) === 5 ? 'selected' : ''}>Every 5 ${distUnit()}</option>
                </select>
              </div>
            </div>

            <div class="overflow-x-auto max-h-[380px] overflow-y-auto rounded-xl border" style="border-color: var(--border);">
              <table class="w-full text-sm text-left">
                <thead class="sticky top-0" style="background: var(--surface-alt);">
                  <tr class="text-xs uppercase" style="color: var(--text-muted);">
                    <th class="px-4 py-2.5">Distance Marker</th>
                    <th class="px-4 py-2.5">Target Split Pace</th>
                    <th class="px-4 py-2.5 text-right">Cumulative Time</th>
                  </tr>
                </thead>
                <tbody class="divide-y" style="border-color: var(--border);">
                  ${splitRows.map((row) => `
                    <tr>
                      <td class="px-4 py-2 font-semibold tabular-nums">${row.marker}</td>
                      <td class="px-4 py-2 tabular-nums">${row.segPace} /${distUnit()}</td>
                      <td class="px-4 py-2 text-right font-bold tabular-nums">${row.cumTime}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;

    el.querySelectorAll('.race-select-btn').forEach((b) => {
      b.addEventListener('click', () => {
        state.activeRaceId = b.dataset.id;
        saveState();
        renderHeader();
        renderRacesTab();
      });
    });
    el.querySelectorAll('.race-del-btn').forEach((b) => {
      b.addEventListener('click', () => {
        openConfirm('Delete Race?', 'This will remove the race and its associated workouts.', () => {
          const id = b.dataset.id;
          state.races = state.races.filter((x) => x.id !== id);
          state.workouts = state.workouts.filter((w) => w.raceId !== id);
          if (state.activeRaceId === id) state.activeRaceId = state.races[0]?.id || '';
          saveState();
          renderHeader();
          renderRacesTab();
          showToast('Race deleted.');
        });
      });
    });
    el.querySelectorAll('.preset-dist-btn').forEach((b) => {
      b.addEventListener('click', () => {
        const km = Number(b.dataset.km);
        const inputUnit = document.getElementById('rc-unit').value;
        document.getElementById('rc-dist').value = inputUnit === 'mi' ? (km * KM_TO_MI).toFixed(2) : km;
      });
    });
    document.getElementById('split-strategy')?.addEventListener('change', (e) => {
      state.splitStrategy = e.target.value;
      saveState();
      renderRacesTab();
    });
    document.getElementById('split-interval')?.addEventListener('change', (e) => {
      state.splitInterval = Number(e.target.value);
      saveState();
      renderRacesTab();
    });
    document.getElementById('race-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const mode = e.submitter?.dataset?.mode || 'update';
      const name = document.getElementById('rc-name').value.trim();
      const date = document.getElementById('rc-date').value;
      const targetTime = document.getElementById('rc-time').value.trim();
      const rawDist = Number(document.getElementById('rc-dist').value);
      const inputUnit = document.getElementById('rc-unit').value;
      const distKmVal = inputUnit === 'mi' ? rawDist / KM_TO_MI : rawDist;
      const rawElev = Number(document.getElementById('rc-elev').value) || 0;
      const elevM = state.unit === 'mi' ? rawElev / M_TO_FT : rawElev;
      const terrain = document.getElementById('rc-terrain').value;
      const weather = document.getElementById('rc-weather').value.trim();
      const notes = document.getElementById('rc-notes').value.trim();

      if (mode === 'create' || !r) {
        const newId = uid();
        state.races.push({ id: newId, name, date, distanceKm: Number(distKmVal.toFixed(2)), targetTime, elevM: Math.round(elevM), terrain, weather, notes });
        state.activeRaceId = newId;
        generateDefaultScheduleForRace(state.races[state.races.length - 1], 8);
        showToast('New race added with starter 8-week schedule!');
      } else {
        Object.assign(r, { name, date, distanceKm: Number(distKmVal.toFixed(2)), targetTime, elevM: Math.round(elevM), terrain, weather, notes });
        showToast('Race details updated!');
      }
      saveState();
      renderHeader();
      renderRacesTab();
    });
  }

  function generateDefaultScheduleForRace(race, numWeeks = 8) {
    state.workouts = state.workouts.filter((w) => w.raceId !== race.id);
    const raceDate = new Date(race.date + 'T00:00:00');
    const dayOfWeek = (raceDate.getDay() + 6) % 7; // Mon=0..Sun=6
    const raceMonday = new Date(raceDate);
    raceMonday.setDate(raceDate.getDate() - dayOfWeek);
    const startMonday = new Date(raceMonday);
    startMonday.setDate(raceMonday.getDate() - (numWeeks - 1) * 7);
    const isoStart = `${startMonday.getFullYear()}-${String(startMonday.getMonth() + 1).padStart(2, '0')}-${String(startMonday.getDate()).padStart(2, '0')}`;

    const peakLong = Math.min(race.distanceKm * 0.9, 32);
    for (let w = 0; w < numWeeks; w++) {
      const isRaceWk = w === numWeeks - 1;
      const prog = numWeeks > 1 ? w / (numWeeks - 2) : 1;
      const longKm = isRaceWk ? race.distanceKm : Number((Math.max(5, race.distanceKm * 0.45 + (peakLong - race.distanceKm * 0.45) * Math.min(1, prog))).toFixed(1));
      const easyKm = isRaceWk ? 4 : Number((Math.max(4, longKm * 0.42)).toFixed(1));
      const midKm = isRaceWk ? 3 : Number((Math.max(4, longKm * 0.5)).toFixed(1));
      const phase = isRaceWk ? 'Race Week' : w === numWeeks - 2 ? 'Taper' : w >= numWeeks - 4 ? 'Peak Build' : 'Base Build';

      const pattern = [
        { type: 'Easy Run', km: easyKm, pace: 'Easy', desc: 'Aerobic recovery pace' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Rest or mobility' },
        { type: isRaceWk ? 'Strides' : 'Tempo Run', km: midKm, pace: isRaceWk ? 'Easy + strides' : 'Steady', desc: isRaceWk ? 'Light shakeout + 3×20s strides' : 'Warm-up, steady effort, cool-down' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Full rest' },
        { type: 'Cross-Training', km: 0, pace: '', desc: 'Core / light walk' },
        { type: 'Rest Day', km: 0, pace: '', desc: 'Prep for long run' },
        { type: 'Long Run', km: longKm, pace: isRaceWk ? 'Goal Race Pace' : 'Easy conversational', desc: isRaceWk ? `RACE DAY — ${race.name}!` : 'Build endurance & practice fueling' }
      ];
      pattern.forEach((p, d) => {
        state.workouts.push({
          id: uid(),
          raceId: race.id,
          week: w + 1,
          phase,
          dayIndex: d,
          date: addDays(isoStart, w * 7 + d),
          type: p.type,
          plannedKm: p.km,
          targetPace: p.pace,
          desc: p.desc,
          status: 'Planned',
          actualKm: null,
          actualTime: '',
          elevM: null,
          hr: null,
          rpe: null,
          notes: ''
        });
      });
    }
  }

  /* ---------------- TAB 3: TRAINING PLAN ---------------- */
  function renderPlanTab() {
    const el = document.getElementById('tab-plan');
    const r = activeRace();
    if (!r) {
      el.innerHTML = `<div class="sp-surface rounded-2xl p-8 text-center">No active race.</div>`;
      return;
    }
    const wks = getRaceWorkouts(r.id);
    const maxWeek = wks.reduce((m, w) => Math.max(m, w.week), 0);

    let weeksHtml = '';
    for (let i = 1; i <= maxWeek; i++) {
      const items = wks.filter((w) => w.week === i).sort((a, b) => a.dayIndex - b.dayIndex);
      const pSum = items.reduce((s, w) => s + (Number(w.plannedKm) || 0), 0);
      const aSum = items.reduce((s, w) => s + (Number(w.actualKm) || 0), 0);
      const pct = pSum > 0 ? Math.min(100, Math.round((aSum / pSum) * 100)) : 0;
      const phase = items[0]?.phase || '';

      weeksHtml += `
        <div class="sp-surface rounded-2xl p-4 sm:p-5">
          <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div class="flex items-center gap-2.5">
              <span class="font-extrabold text-base">Week ${i}</span>
              <span class="text-xs font-semibold px-2 py-0.5 rounded-full" style="background: var(--accent-soft); color: var(--accent-text);">${escapeHtml(phase)}</span>
              <span class="text-xs" style="color: var(--text-muted);">${items[0] ? formatShortDate(items[0].date) : ''} – ${items[items.length - 1] ? formatShortDate(items[items.length - 1].date) : ''}</span>
            </div>
            <div class="flex items-center gap-3 text-xs tabular-nums">
              <span><strong>${displayDist(aSum)}</strong> / ${displayDist(pSum)} ${distUnit()} (${pct}%)</span>
              <div class="w-24 h-2 rounded-full overflow-hidden" style="background: var(--surface-alt);">
                <div class="h-full rounded-full" style="background: var(--accent); width: ${pct}%;"></div>
              </div>
            </div>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            ${items.map((w) => {
              const isDone = w.status === 'Completed' || w.status === 'Modified';
              const isSkip = w.status === 'Skipped';
              const isSelected = swapSourceId === w.id;
              return `
                <div class="day-card sp-surface-alt rounded-xl p-2.5 flex flex-col justify-between min-h-[116px] cursor-pointer ${isSelected ? 'swap-selected' : ''} ${isSkip ? 'opacity-55' : ''}"
                     draggable="true" data-wk-id="${escapeHtml(w.id)}" data-week="${w.week}">
                  <div>
                    <div class="flex items-center justify-between text-[11px] font-semibold mb-1" style="color: var(--text-muted);">
                      <span>${DAY_NAMES[w.dayIndex]} · ${formatShortDate(w.date)}</span>
                      ${isDone ? '<span class="text-emerald-500 font-bold">✓</span>' : isSkip ? '<span class="text-red-500 font-bold">×</span>' : ''}
                    </div>
                    <span class="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${wkClass(w.type)}">${escapeHtml(w.type)}</span>
                    ${w.plannedKm > 0 ? `<div class="text-sm font-extrabold tabular-nums mt-1.5">${displayDist(w.plannedKm)} ${distUnit()}</div>` : `<div class="text-xs mt-1.5 opacity-60">No mileage</div>`}
                    <div class="text-[11px] leading-snug mt-1 line-clamp-2" style="color: var(--text-muted);">${escapeHtml(w.desc)}</div>
                  </div>
                  <div class="flex items-center justify-between mt-2 pt-1.5 border-t text-[10px]" style="border-color: var(--border);">
                    <button type="button" class="font-semibold hover:underline swap-btn" data-id="${escapeHtml(w.id)}" style="color: var(--accent-text);">${isSelected ? 'Cancel' : 'Swap'}</button>
                    <button type="button" class="font-semibold hover:underline edit-btn" data-id="${escapeHtml(w.id)}">Log / Edit</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    el.innerHTML = `
      <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="font-bold text-lg">${escapeHtml(r.name)} — Weekly Schedule</h2>
            <p class="text-xs" style="color: var(--text-muted);">Drag &amp; drop any two days within a week to swap workouts (or click <strong>Swap</strong>). Click <strong>Log / Edit</strong> to record actual runs.</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button id="btn-regen-plan" class="sp-btn-secondary">Reset Auto Schedule</button>
            <button id="btn-goto-ai-gen" class="sp-btn-primary flex items-center gap-1.5"><i data-lucide="sparkles" class="w-3.5 h-3.5"></i> Generate with AI</button>
          </div>
        </div>
        ${swapSourceId ? `<div class="text-xs font-semibold px-3 py-2 rounded-lg" style="background: var(--accent-soft); color: var(--accent-text);">Swap mode active: click another day card in the same week to swap workouts.</div>` : ''}
        ${weeksHtml || `<div class="sp-surface rounded-2xl p-8 text-center">No workouts yet. Click <strong>Reset Auto Schedule</strong> or <strong>Generate with AI</strong>.</div>`}
      </div>
    `;

    document.getElementById('btn-goto-ai-gen')?.addEventListener('click', () => switchTab('ai'));
    document.getElementById('btn-regen-plan')?.addEventListener('click', () => {
      openConfirm('Reset Auto Schedule?', 'This replaces all workouts for this race with a fresh balanced plan.', () => {
        generateDefaultScheduleForRace(r, 10);
        saveState();
        renderPlanTab();
        showToast('Schedule reset to balanced 10-week plan.');
      });
    });

    // Click handlers for Edit & Swap
    el.querySelectorAll('.edit-btn').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        openWorkoutModal(b.dataset.id);
      });
    });
    el.querySelectorAll('.swap-btn').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = b.dataset.id;
        if (swapSourceId === id) {
          swapSourceId = null;
          renderPlanTab();
          return;
        }
        if (swapSourceId) {
          swapWorkouts(swapSourceId, id);
          swapSourceId = null;
          return;
        }
        swapSourceId = id;
        renderPlanTab();
      });
    });

    // Card click & Drag-and-Drop
    let draggedId = null;
    el.querySelectorAll('.day-card').forEach((card) => {
      const id = card.dataset.wkId;
      card.addEventListener('click', () => {
        if (swapSourceId && swapSourceId !== id) {
          swapWorkouts(swapSourceId, id);
          swapSourceId = null;
        } else if (!swapSourceId) {
          openWorkoutModal(id);
        }
      });
      card.addEventListener('dragstart', (e) => {
        draggedId = id;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', id);
      });
      card.addEventListener('dragover', (e) => {
        e.preventDefault();
        card.classList.add('drag-over');
      });
      card.addEventListener('dragleave', () => card.classList.remove('drag-over'));
      card.addEventListener('drop', (e) => {
        e.preventDefault();
        card.classList.remove('drag-over');
        const src = draggedId || e.dataTransfer.getData('text/plain');
        if (src && src !== id) swapWorkouts(src, id);
        draggedId = null;
      });
    });
  }

  function swapWorkouts(idA, idB) {
    const a = state.workouts.find((w) => w.id === idA);
    const b = state.workouts.find((w) => w.id === idB);
    if (!a || !b) return;
    if (a.week !== b.week) {
      showToast('Swap workouts within the same week.', true);
      renderPlanTab();
      return;
    }
    const fields = ['type', 'plannedKm', 'targetPace', 'desc', 'status', 'actualKm', 'actualTime', 'elevM', 'hr', 'rpe', 'notes'];
    fields.forEach((f) => {
      const tmp = a[f];
      a[f] = b[f];
      b[f] = tmp;
    });
    saveState();
    renderPlanTab();
    showToast(`Swapped ${DAY_NAMES[a.dayIndex]} and ${DAY_NAMES[b.dayIndex]} (Week ${a.week}).`);
  }

  /* ---------------- TAB 4: LOG & HISTORY ---------------- */
  function renderLogTab() {
    const el = document.getElementById('tab-log');
    const r = activeRace();
    const wks = r ? getRaceWorkouts(r.id) : [];
    const logged = wks.filter((w) => (w.actualKm && w.actualKm > 0) || w.status === 'Completed' || w.status === 'Modified' || w.status === 'Skipped')
      .sort((a, b) => b.date.localeCompare(a.date));

    el.innerHTML = `
      <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="font-bold text-lg">Logged Runs &amp; History</h2>
            <p class="text-xs" style="color: var(--text-muted);">Showing ${logged.length} logged entries for <strong>${r ? escapeHtml(r.name) : ''}</strong>.</p>
          </div>
          <button id="log-quick-add" class="sp-btn-primary text-xs">+ Log Next Planned Run</button>
        </div>

        <div class="sp-surface rounded-2xl overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-sm text-left">
              <thead style="background: var(--surface-alt);">
                <tr class="text-xs uppercase" style="color: var(--text-muted);">
                  <th class="px-4 py-3">Date</th>
                  <th class="px-4 py-3">Type</th>
                  <th class="px-4 py-3">Status</th>
                  <th class="px-4 py-3">Planned / Actual</th>
                  <th class="px-4 py-3">Time</th>
                  <th class="px-4 py-3">Avg Pace</th>
                  <th class="px-4 py-3">Elev / HR / RPE</th>
                  <th class="px-4 py-3">Notes</th>
                  <th class="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody class="divide-y" style="border-color: var(--border);">
                ${logged.length ? logged.map((w) => {
                  const sec = parseTimeToSec(w.actualTime);
                  const d = state.unit === 'mi' ? (w.actualKm || 0) * KM_TO_MI : (w.actualKm || 0);
                  const pace = d > 0 && sec > 0 ? `${formatPace(sec / d)} /${distUnit()}` : '—';
                  return `
                    <tr>
                      <td class="px-4 py-2.5 whitespace-nowrap tabular-nums">${escapeHtml(w.date)}</td>
                      <td class="px-4 py-2.5"><span class="text-[11px] font-bold px-2 py-0.5 rounded-full ${wkClass(w.type)}">${escapeHtml(w.type)}</span></td>
                      <td class="px-4 py-2.5 text-xs font-semibold">${escapeHtml(w.status)}</td>
                      <td class="px-4 py-2.5 tabular-nums">${displayDist(w.plannedKm)} / <strong>${w.actualKm ? displayDist(w.actualKm) : '0.0'}</strong> ${distUnit()}</td>
                      <td class="px-4 py-2.5 tabular-nums">${escapeHtml(w.actualTime || '—')}</td>
                      <td class="px-4 py-2.5 tabular-nums font-semibold">${pace}</td>
                      <td class="px-4 py-2.5 text-xs tabular-nums">${w.elevM != null ? `${displayElev(w.elevM)}${elevUnit()}` : '—'} · ${w.hr ? `${w.hr} bpm` : '—'} · ${w.rpe ? `RPE ${w.rpe}` : '—'}</td>
                      <td class="px-4 py-2.5 text-xs max-w-[200px] truncate" style="color: var(--text-muted);">${escapeHtml(w.notes || '—')}</td>
                      <td class="px-4 py-2.5 text-right"><button class="text-xs font-semibold hover:underline log-edit-btn" data-id="${escapeHtml(w.id)}" style="color: var(--accent-text);">Edit</button></td>
                    </tr>
                  `;
                }).join('') : `<tr><td colspan="9" class="px-4 py-10 text-center text-sm" style="color: var(--text-muted);">No runs logged yet. Click <strong>Log Next Planned Run</strong> or pick any day in the Training Plan tab.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    el.querySelectorAll('.log-edit-btn').forEach((b) => b.addEventListener('click', () => openWorkoutModal(b.dataset.id)));
    document.getElementById('log-quick-add')?.addEventListener('click', () => {
      const next = wks.filter((w) => w.type !== 'Rest Day' && w.status === 'Planned').sort((a, b) => a.date.localeCompare(b.date))[0];
      if (next) openWorkoutModal(next.id);
      else showToast('No remaining planned workouts.');
    });
  }

  /* ---------------- TAB 5: AI COACH (BYOE) ---------------- */
  function renderAiTab() {
    const el = document.getElementById('tab-ai');
    const r = activeRace();
    const wks = r ? getRaceWorkouts(r.id) : [];
    const logged = wks.filter((w) => (w.actualKm && w.actualKm > 0) || w.notes);

    el.innerHTML = `
      <div class="space-y-5">
        ${!aiConfig.apiKey ? `
          <div class="sp-surface rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3" style="border-left: 4px solid var(--warning);">
            <div class="text-sm"><strong>AI endpoint not configured yet.</strong> Add your Google Gemini or OpenAI-compatible API key in Settings to unlock live AI generation and run analysis.</div>
            <button id="ai-open-settings-inline" class="sp-btn-primary text-xs">Open AI Settings</button>
          </div>
        ` : `
          <div class="sp-surface rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span class="flex items-center gap-2"><span class="w-2 h-2 rounded-full bg-emerald-500"></span> Connected to <strong>${escapeHtml(aiConfig.provider === 'gemini' ? 'Google Gemini' : 'OpenAI-Compatible')}</strong> · Model: <code>${escapeHtml(aiConfig.model)}</code></span>
            <button id="ai-open-settings-inline" class="font-semibold hover:underline" style="color: var(--accent-text);">Change Settings</button>
          </div>
        `}

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <!-- Workflow 1: Strategy Generator -->
          <div class="sp-surface rounded-2xl p-5 flex flex-col">
            <div class="flex items-center gap-2 mb-1">
              <i data-lucide="calendar-plus" class="w-5 h-5" style="color: var(--accent);"></i>
              <h2 class="font-bold text-base">AI Training Strategy Generator</h2>
            </div>
            <p class="text-xs mb-4" style="color: var(--text-muted);">Sends your baseline fitness and race target to your AI endpoint, parses strict JSON, and populates your weekly Training Plan.</p>
            <form id="ai-gen-form" class="space-y-3 flex-1">
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-semibold mb-1">Recent 5K Time</label>
                  <input type="text" id="ai-5k" class="sp-input tabular-nums" value="${escapeHtml(state.baseline.fiveK)}" placeholder="24:12" />
                </div>
                <div>
                  <label class="block text-xs font-semibold mb-1">Recent 10K Time</label>
                  <input type="text" id="ai-10k" class="sp-input tabular-nums" value="${escapeHtml(state.baseline.tenK)}" placeholder="56:54" />
                </div>
                <div>
                  <label class="block text-xs font-semibold mb-1">Weeks to Generate</label>
                  <input type="number" id="ai-weeks" class="sp-input tabular-nums" min="2" max="16" value="6" />
                </div>
                <div>
                  <label class="block text-xs font-semibold mb-1">Run Days / Week</label>
                  <input type="number" id="ai-days" class="sp-input tabular-nums" min="2" max="6" value="4" />
                </div>
              </div>
              <div>
                <label class="block text-xs font-semibold mb-1">Constraints / Preferences</label>
                <input type="text" id="ai-prefs" class="sp-input" placeholder="e.g. Prefer evening midweek runs, Sunday morning long run" />
              </div>
              <button type="submit" id="ai-gen-btn" class="sp-btn-primary w-full flex items-center justify-center gap-2">
                <i data-lucide="sparkles" class="w-4 h-4"></i> Generate &amp; Apply AI Plan
              </button>
              <div id="ai-gen-status" class="text-xs mt-2"></div>
            </form>
          </div>

          <!-- Workflow 2: Run & Race Analyzer -->
          <div class="sp-surface rounded-2xl p-5 flex flex-col">
            <div class="flex items-center gap-2 mb-1">
              <i data-lucide="line-chart" class="w-5 h-5" style="color: var(--accent);"></i>
              <h2 class="font-bold text-base">AI Run &amp; Race Result Analyzer</h2>
            </div>
            <p class="text-xs mb-4" style="color: var(--text-muted);">Select a logged workout or paste raw split/summary metrics for structured coaching feedback.</p>
            <form id="ai-analyze-form" class="space-y-3 flex-1">
              <div>
                <label class="block text-xs font-semibold mb-1">Load from Logged Workout (Optional)</label>
                <select id="ai-pick-workout" class="sp-input">
                  <option value="">— Paste custom run metrics below —</option>
                  ${logged.map((w) => `<option value="${escapeHtml(w.id)}">${escapeHtml(w.date)} · ${escapeHtml(w.type)} (${displayDist(w.actualKm || w.plannedKm)} ${distUnit()})</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="block text-xs font-semibold mb-1">Run Metrics &amp; Splits</label>
                <textarea id="ai-run-data" rows="4" class="sp-input text-xs" placeholder="Example: 10.50 km in 58:37 (5:35/km), 40m elev gain, evening run, felt strong until km 8."></textarea>
              </div>
              <button type="submit" id="ai-analyze-btn" class="sp-btn-primary w-full flex items-center justify-center gap-2">
                <i data-lucide="brain" class="w-4 h-4"></i> Analyze Performance
              </button>
              <div id="ai-analyze-status" class="text-xs mt-2"></div>
            </form>
          </div>
        </div>

        <div id="ai-output-card" class="sp-surface rounded-2xl p-5 ${state.aiHistory.length ? '' : 'hidden'}">
          <h3 class="font-bold text-base mb-3">Coach Feedback History</h3>
          <div id="ai-output-body" class="space-y-3">
            ${state.aiHistory.slice(0, 5).map((item) => `
              <div class="sp-surface-alt rounded-xl p-4 text-sm whitespace-pre-wrap">
                <div class="text-[11px] font-bold uppercase tracking-wider mb-1.5" style="color: var(--accent-text);">${escapeHtml(item.title)} · ${escapeHtml(item.date)}</div>
                <div>${escapeHtml(item.text)}</div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;

    document.getElementById('ai-open-settings-inline')?.addEventListener('click', openAiModal);
    document.getElementById('ai-pick-workout')?.addEventListener('change', (e) => {
      const w = state.workouts.find((x) => x.id === e.target.value);
      if (!w) return;
      document.getElementById('ai-run-data').value =
        `Date: ${w.date} | Type: ${w.type}\nDistance: ${w.actualKm || w.plannedKm} km | Moving Time: ${w.actualTime || 'N/A'}\nElevation: ${w.elevM ?? 'N/A'} m | Avg HR: ${w.hr ?? 'N/A'} bpm | RPE: ${w.rpe ?? 'N/A'}/10\nNotes: ${w.notes || w.desc}`;
    });

    document.getElementById('ai-gen-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!ensureAiKey('ai-gen-status')) return;
      const rTarget = activeRace();
      if (!rTarget) return;
      const statusEl = document.getElementById('ai-gen-status');
      const btn = document.getElementById('ai-gen-btn');
      const fiveK = document.getElementById('ai-5k').value.trim();
      const tenK = document.getElementById('ai-10k').value.trim();
      const weeks = Math.min(16, Math.max(2, Number(document.getElementById('ai-weeks').value) || 6));
      const runDays = Math.min(6, Math.max(2, Number(document.getElementById('ai-days').value) || 4));
      const prefs = document.getElementById('ai-prefs').value.trim();

      const prompt = `You are a running coach. Return ONLY valid JSON (no markdown fences, no extra prose) for a ${weeks}-week training plan leading to "${rTarget.name}" (${rTarget.distanceKm} km, goal ${rTarget.targetTime}, elev ${rTarget.elevM}m, terrain ${rTarget.terrain}). Athlete baseline: 5K ${fiveK}, 10K ${tenK}, run days/week: ${runDays}. Preferences: ${prefs || 'balanced'}.
Strict JSON schema:
{"weeks":[{"week":1,"phase":"Base Build","days":[{"dayIndex":0,"type":"Easy Run","plannedKm":6,"targetPace":"6:15-6:45 /km","desc":"Easy aerobic run"}]}]}
Use dayIndex 0=Mon through 6=Sun (7 items per week). Allowed type values: "Easy Run","Tempo Run","Intervals","Strides","Long Run","Cross-Training","Rest Day".`;

      btn.disabled = true;
      statusEl.innerHTML = `<span style="color: var(--accent-text);">Generating ${weeks}-week plan via ${escapeHtml(aiConfig.model)}...</span>`;
      try {
        const text = await callAiEndpoint(prompt, true);
        const cleaned = text.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
        const parsed = JSON.parse(cleaned);
        if (!parsed.weeks || !Array.isArray(parsed.weeks) || !parsed.weeks.length) {
          throw new Error('AI response JSON missing "weeks" array.');
        }
        applyAiPlanToRace(rTarget, parsed.weeks);
        state.baseline.fiveK = fiveK;
        state.baseline.tenK = tenK;
        saveState();
        statusEl.innerHTML = `<span class="text-emerald-600 font-semibold">Success! Populated ${parsed.weeks.length} weeks into your Training Plan.</span>`;
        showToast('AI training plan applied!');
      } catch (err) {
        statusEl.innerHTML = `<span style="color: var(--danger);">Error: ${escapeHtml(err.message)}</span>`;
      } finally {
        btn.disabled = false;
      }
    });

    document.getElementById('ai-analyze-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!ensureAiKey('ai-analyze-status')) return;
      const statusEl = document.getElementById('ai-analyze-status');
      const btn = document.getElementById('ai-analyze-btn');
      const runData = document.getElementById('ai-run-data').value.trim();
      if (!runData) {
        statusEl.innerHTML = `<span style="color: var(--danger);">Please paste run metrics or select a logged workout.</span>`;
        return;
      }
      const rTarget = activeRace();
      const prompt = `You are an expert running coach. Analyze this run for an athlete targeting "${rTarget?.name || 'Race'}" (${rTarget?.distanceKm || 21.1} km on ${rTarget?.date || 'upcoming'}, goal ${rTarget?.targetTime || 'finish strong'}).
Run data:
${runData}
Respond clearly with 3 concise sections:
1. Pacing Consistency & Elevation Impact
2. Readiness Assessment Toward Target Race
3. Actionable Adjustments for Next Week`;

      btn.disabled = true;
      statusEl.innerHTML = `<span style="color: var(--accent-text);">Analyzing run with ${escapeHtml(aiConfig.model)}...</span>`;
      try {
        const reply = await callAiEndpoint(prompt, false);
        state.aiHistory.unshift({
          title: 'Run Analysis',
          date: new Date().toLocaleString(),
          text: reply
        });
        saveState();
        renderAiTab();
        showToast('Run analysis ready!');
      } catch (err) {
        statusEl.innerHTML = `<span style="color: var(--danger);">Error: ${escapeHtml(err.message)}</span>`;
      } finally {
        btn.disabled = false;
      }
    });
  }

  function applyAiPlanToRace(race, aiWeeks) {
    state.workouts = state.workouts.filter((w) => w.raceId !== race.id);
    const raceDate = new Date(race.date + 'T00:00:00');
    const dayOfWeek = (raceDate.getDay() + 6) % 7;
    const raceMonday = new Date(raceDate);
    raceMonday.setDate(raceDate.getDate() - dayOfWeek);
    const startMonday = new Date(raceMonday);
    startMonday.setDate(raceMonday.getDate() - (aiWeeks.length - 1) * 7);
    const isoStart = `${startMonday.getFullYear()}-${String(startMonday.getMonth() + 1).padStart(2, '0')}-${String(startMonday.getDate()).padStart(2, '0')}`;

    aiWeeks.forEach((wk, wIdx) => {
      const daysArr = Array.isArray(wk.days) ? wk.days : [];
      for (let d = 0; d < 7; d++) {
        const found = daysArr.find((x) => Number(x.dayIndex) === d) || daysArr[d] || { type: 'Rest Day', plannedKm: 0, targetPace: '', desc: 'Rest' };
        state.workouts.push({
          id: uid(),
          raceId: race.id,
          week: wIdx + 1,
          phase: wk.phase || `Week ${wIdx + 1}`,
          dayIndex: d,
          date: addDays(isoStart, wIdx * 7 + d),
          type: found.type || 'Easy Run',
          plannedKm: Number(found.plannedKm) || 0,
          targetPace: found.targetPace || '',
          desc: found.desc || '',
          status: 'Planned',
          actualKm: null,
          actualTime: '',
          elevM: null,
          hr: null,
          rpe: null,
          notes: ''
        });
      }
    });
  }

  function ensureAiKey(statusId) {
    if (!aiConfig.apiKey || !aiConfig.apiKey.trim()) {
      const s = document.getElementById(statusId);
      if (s) s.innerHTML = `<span style="color: var(--danger);">Missing API key. Click AI Settings above to configure.</span>`;
      openAiModal();
      return false;
    }
    return true;
  }

  async function callAiEndpoint(prompt, expectJson) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    try {
      if (aiConfig.provider === 'gemini') {
        const model = (aiConfig.model || 'gemini-3.5-flash-lite').trim().replace(/^models\//i, '');
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(aiConfig.apiKey.trim())}`;
        const body = {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: expectJson ? { responseMimeType: 'application/json', temperature: 0.4 } : { temperature: 0.5 }
        };
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: controller.signal
        });
        if (!res.ok) {
          const errText = await res.text();
          throw new Error(`Gemini API ${res.status}: ${errText.slice(0, 180)}`);
        }
        const data = await res.json();
        const out = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!out) throw new Error('Empty response from Gemini.');
        return out;
      } else {
        const base = (aiConfig.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
        const url = `${base}/chat/completions`;
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${aiConfig.apiKey.trim()}`
          },
          body: JSON.stringify({
            model: aiConfig.model || 'gpt-4o-mini',
            messages: [{ role: 'user', content: prompt }],
            temperature: expectJson ? 0.3 : 0.5
          }),
          signal: controller.signal
        });
        if (!res.ok) {
          const errText = await res.text();
          throw new Error(`Endpoint ${res.status}: ${errText.slice(0, 180)}`);
        }
        const data = await res.json();
        const out = data?.choices?.[0]?.message?.content;
        if (!out) throw new Error('Empty response from AI endpoint.');
        return out;
      }
    } catch (err) {
      if (err.name === 'AbortError') throw new Error('Request timed out after 45 seconds.');
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  /* ---------------- MODALS ---------------- */
  function openWorkoutModal(id) {
    const w = state.workouts.find((x) => x.id === id);
    if (!w) return;
    document.getElementById('wk-id').value = w.id;
    document.getElementById('wk-modal-title').textContent = `Week ${w.week} · ${DAY_NAMES[w.dayIndex]} (${formatShortDate(w.date)})`;
    document.getElementById('wk-modal-subtitle').textContent = `Phase: ${w.phase}`;
    document.getElementById('wk-type').value = w.type;
    document.getElementById('wk-status').value = w.status;
    document.getElementById('wk-planned-dist').value = w.plannedKm != null ? Number(displayDist(w.plannedKm, 2)) : 0;
    document.getElementById('wk-target-pace').value = w.targetPace || '';
    document.getElementById('wk-desc').value = w.desc || '';
    document.getElementById('wk-actual-dist').value = w.actualKm != null ? Number(displayDist(w.actualKm, 2)) : '';
    document.getElementById('wk-actual-time').value = w.actualTime || '';
    document.getElementById('wk-elev').value = w.elevM != null ? displayElev(w.elevM) : '';
    document.getElementById('wk-hr').value = w.hr ?? '';
    document.getElementById('wk-rpe').value = w.rpe ?? '';
    document.getElementById('wk-notes').value = w.notes || '';
    updateAutoPaceField();
    document.getElementById('workout-modal').classList.remove('hidden');
  }

  function updateAutoPaceField() {
    const d = Number(document.getElementById('wk-actual-dist').value);
    const t = parseTimeToSec(document.getElementById('wk-actual-time').value);
    document.getElementById('wk-actual-pace').value = d > 0 && t > 0 ? `${formatPace(t / d)} /${distUnit()}` : '—';
  }

  function openAiModal() {
    document.getElementById('ai-provider').value = aiConfig.provider;
    document.getElementById('ai-base-url').value = aiConfig.baseUrl || 'https://api.openai.com/v1';
    document.getElementById('ai-model').value = aiConfig.model || 'gemini-3.5-flash-lite';
    document.getElementById('ai-api-key').value = aiConfig.apiKey || '';
    toggleProviderFields();
    document.getElementById('ai-modal').classList.remove('hidden');
  }

  function toggleProviderFields() {
    const p = document.getElementById('ai-provider').value;
    document.getElementById('ai-base-url-wrap').classList.toggle('hidden', p === 'gemini');
    document.getElementById('ai-model-hint').innerHTML = p === 'gemini'
      ? 'Recommended: <code>gemini-3.5-flash-lite</code> or <code>gemini-3.5-pro</code>'
      : 'Examples: <code>gpt-4o-mini</code>, <code>llama-3.3-70b-versatile</code>, <code>anthropic/claude-3.5-sonnet</code>';
  }

  /* ---------------- EVENT BINDINGS ---------------- */
  function bindEvents() {
    document.querySelectorAll('.sp-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    document.getElementById('header-race-select')?.addEventListener('change', (e) => {
      state.activeRaceId = e.target.value;
      saveState();
      renderActiveTab();
    });

    document.getElementById('unit-toggle-btn')?.addEventListener('click', () => {
      state.unit = state.unit === 'km' ? 'mi' : 'km';
      saveState();
      renderHeader();
      renderActiveTab();
    });

    document.getElementById('theme-toggle-btn')?.addEventListener('click', () => {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      saveState();
      applyTheme();
      if (state.activeTab === 'overview') renderOverview();
    });

    document.getElementById('ai-settings-btn')?.addEventListener('click', openAiModal);
    document.getElementById('ai-modal-close')?.addEventListener('click', () => document.getElementById('ai-modal').classList.add('hidden'));
    document.getElementById('ai-cancel-btn')?.addEventListener('click', () => document.getElementById('ai-modal').classList.add('hidden'));
    document.getElementById('ai-provider')?.addEventListener('change', toggleProviderFields);
    document.getElementById('ai-clear-key')?.addEventListener('click', () => {
      aiConfig.apiKey = '';
      document.getElementById('ai-api-key').value = '';
      saveAiConfig();
      showToast('API key cleared from browser storage.');
      if (state.activeTab === 'ai') renderAiTab();
    });
    document.getElementById('ai-settings-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      aiConfig.provider = document.getElementById('ai-provider').value;
      aiConfig.baseUrl = document.getElementById('ai-base-url').value.trim();
      aiConfig.model = document.getElementById('ai-model').value.trim() || (aiConfig.provider === 'gemini' ? 'gemini-3.5-flash-lite' : 'gpt-4o-mini');
      aiConfig.apiKey = document.getElementById('ai-api-key').value.trim();
      saveAiConfig();
      document.getElementById('ai-modal').classList.add('hidden');
      showToast('AI settings saved locally.');
      if (state.activeTab === 'ai') renderAiTab();
    });

    // Data dropdown
    const dataMenu = document.getElementById('data-menu');
    document.getElementById('data-menu-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      dataMenu.classList.toggle('hidden');
    });
    document.addEventListener('click', () => dataMenu.classList.add('hidden'));

    document.getElementById('btn-export-json')?.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `striderplan-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Backup exported as JSON.');
    });

    document.getElementById('btn-import-trigger')?.addEventListener('click', () => {
      document.getElementById('import-file-input').click();
    });
    document.getElementById('import-file-input')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          if (!parsed.races || !parsed.workouts) throw new Error('Invalid StriderPlan backup file.');
          state = parsed;
          saveState();
          applyTheme();
          renderHeader();
          switchTab(state.activeTab || 'overview');
          showToast('Backup restored successfully!');
        } catch (err) {
          showToast(`Import failed: ${err.message}`, true);
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    document.getElementById('btn-load-sample')?.addEventListener('click', () => {
      openConfirm('Load Sample Data?', 'This replaces your current local races and logs with the sample 10-week Half Marathon plan.', () => {
        state = createSampleState();
        saveState();
        applyTheme();
        renderHeader();
        switchTab('overview');
        showToast('Sample data loaded!');
      });
    });

    // Workout Modal
    document.getElementById('wk-modal-close')?.addEventListener('click', () => document.getElementById('workout-modal').classList.add('hidden'));
    document.getElementById('wk-cancel-btn')?.addEventListener('click', () => document.getElementById('workout-modal').classList.add('hidden'));
    document.getElementById('wk-actual-dist')?.addEventListener('input', updateAutoPaceField);
    document.getElementById('wk-actual-time')?.addEventListener('input', updateAutoPaceField);
    document.getElementById('wk-clear-log')?.addEventListener('click', () => {
      document.getElementById('wk-status').value = 'Planned';
      document.getElementById('wk-actual-dist').value = '';
      document.getElementById('wk-actual-time').value = '';
      document.getElementById('wk-elev').value = '';
      document.getElementById('wk-hr').value = '';
      document.getElementById('wk-rpe').value = '';
      document.getElementById('wk-notes').value = '';
      updateAutoPaceField();
    });

    document.getElementById('workout-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('wk-id').value;
      const w = state.workouts.find((x) => x.id === id);
      if (!w) return;
      const factor = state.unit === 'mi' ? KM_TO_MI : 1;
      const eFactor = state.unit === 'mi' ? M_TO_FT : 1;
      const plannedRaw = Number(document.getElementById('wk-planned-dist').value) || 0;
      const actualRaw = document.getElementById('wk-actual-dist').value;
      const elevRaw = document.getElementById('wk-elev').value;
      const hrRaw = document.getElementById('wk-hr').value;
      const rpeRaw = document.getElementById('wk-rpe').value;

      w.type = document.getElementById('wk-type').value;
      w.status = document.getElementById('wk-status').value;
      w.plannedKm = Number((plannedRaw / factor).toFixed(2));
      w.targetPace = document.getElementById('wk-target-pace').value.trim();
      w.desc = document.getElementById('wk-desc').value.trim();
      w.actualKm = actualRaw !== '' ? Number((Number(actualRaw) / factor).toFixed(2)) : null;
      w.actualTime = document.getElementById('wk-actual-time').value.trim();
      w.elevM = elevRaw !== '' ? Math.round(Number(elevRaw) / eFactor) : null;
      w.hr = hrRaw !== '' ? Number(hrRaw) : null;
      w.rpe = rpeRaw !== '' ? Number(rpeRaw) : null;
      w.notes = document.getElementById('wk-notes').value.trim();

      saveState();
      document.getElementById('workout-modal').classList.add('hidden');
      renderActiveTab();
      showToast('Workout saved!');
    });

    // Confirm Modal
    document.getElementById('confirm-cancel')?.addEventListener('click', () => {
      confirmCallback = null;
      document.getElementById('confirm-modal').classList.add('hidden');
    });
    document.getElementById('confirm-ok')?.addEventListener('click', () => {
      document.getElementById('confirm-modal').classList.add('hidden');
      if (typeof confirmCallback === 'function') confirmCallback();
      confirmCallback = null;
    });
  }

  // Initialize
  applyTheme();
  bindEvents();
  renderHeader();
  switchTab(state.activeTab || 'overview');
})();
