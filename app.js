let state = {
  xp: 0, streak: 1, lastActiveDate: new Date().toDateString(),
  twisterIndex: 0, twisterDoneToday: false,
  jackCompletedSteps: [], jackFullCompleted: false, jackDate: null,
  completedGymIds: [], completedReverse: [], completedAssoc: [], completedRetell: [], completedCroc: [], completedFacts: [],
  improvDoneToday: false, letterStoryDoneToday: false, letterToday: null, dailyBonusGiven: false,
  assocIndex: 0, crocIndex: 0, activeTab: 'home', gameSub: 'reverse',
  mannerIdx: 0, pencilIdx: 0,
  retellIndex: 0, seenRetell: [],
  unlockedAchievements: [],
  apiToken: localStorage.getItem('slovodel_apify_token') || ''
};

function loadState() {
  const saved = localStorage.getItem(SAVE_KEY);
  if (saved) { try { state = { ...state, ...JSON.parse(saved) }; } catch (e) { } }
  // Back-compat defaults for newer fields
  if (!Array.isArray(state.jackCompletedSteps)) state.jackCompletedSteps = [];
  if (typeof state.jackDate === 'undefined') state.jackDate = null;
  if (typeof state.xp !== 'number' || isNaN(state.xp)) state.xp = 0;
  if (!Array.isArray(state.completedGymIds)) state.completedGymIds = [];
  // Drop ids of exercises that no longer exist (e.g. merged exercise 9 -> 5)
  const validGymIds = GYM_EXERCISES.map(e => e.id);
  state.completedGymIds = state.completedGymIds.filter(id => validGymIds.includes(id));
  const today = new Date().toDateString();
  const todayKey = todayStr();
  if (state.lastActiveDate !== today) {
    state.twisterDoneToday = false;
    state.improvDoneToday = false;
    state.letterStoryDoneToday = false;
    state.letterToday = null; // новая буква дня
    state.dailyBonusGiven = false;
    state.twisterIndex = (state.twisterIndex + 1) % TWISTERS.length;
    state.completedGymIds = [];
    state.pencilIdx = (state.pencilIdx + 1) % PENCIL_TEXTS.length; // новый текст с карандашом
    state.lastActiveDate = today;
    state.streak += 1;
    saveState();
  }
  // Jack's House: reset steps if last completion was on a previous calendar day
  if (state.jackDate !== todayKey) {
    state.jackCompletedSteps = [];
    state.jackFullCompleted = false;
    state.jackDate = todayKey;
    saveState();
  }
}

function saveState() {
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  updateHeader(); renderDailySummary(); checkAchievements();
}

function addXP(base, l) {
  const lvl = Math.max(1, Math.floor(state.xp / XP_PER_LEVEL) + 1);
  const factor = 1 + 0.05 * (lvl - 1);
  const a = Math.round(base * factor);
  state.xp += a;
  saveState();
  showToast(`+${a} XP${l ? ' • ' + l : ''}`);
}

function showToast(m, w) {
  const t = document.getElementById('toast');
  t.textContent = m;
  t.classList.toggle('warn', !!w);
  t.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => t.classList.remove('show'), 2400);
}

let sharedAudioCtx = null;

function unlockAudio() {
  try {
    if (!sharedAudioCtx) {
      sharedAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume();
    }
  } catch (e) { }
}

function playBeep() {
  try {
    unlockAudio();
    const ctx = sharedAudioCtx;
    if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(784, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(1046.5, ctx.currentTime + 0.12);
    g.gain.setValueAtTime(0.15, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.35);
  } catch (e) { }
}

function updateHeader() {
  const lv = Math.floor(state.xp / XP_PER_LEVEL) + 1, cur = state.xp % XP_PER_LEVEL;
  document.getElementById('rankLabel').textContent = `Ур. ${lv} • ${rankForLevel(lv)}`;
  document.getElementById('xpText').textContent = `${cur} / ${XP_PER_LEVEL} XP (Всего: ${state.xp})`;
  document.getElementById('xpBar').style.width = `${(cur / XP_PER_LEVEL) * 100}%`;
  document.getElementById('streakBadge').textContent = `🔥 ${state.streak} дн.`;
  let currentAv = AVATARS[0];
  for (let av of AVATARS) { if (state.xp >= av.xp) currentAv = av; }
  document.getElementById('avatarIcon').textContent = currentAv.icon;
  document.getElementById('avatarName').textContent = currentAv.name;
}

function checkAchievements() {
  let newUnlocked = false;
  ACHIEVEMENTS.forEach(ach => {
    if (!state.unlockedAchievements.includes(ach.id) && ach.cond()) {
      state.unlockedAchievements.push(ach.id);
      newUnlocked = true;
      showToast(`🏆 Достижение: ${ach.name}!`, false);
    }
  });
  if (newUnlocked) {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    renderAchievements();
  }
}

function renderAchievements() {
  const grid = document.getElementById('achievementsGrid');
  if (!grid) return;
  grid.innerHTML = ACHIEVEMENTS.map(a => {
    const un = state.unlockedAchievements.includes(a.id);
    return `<div class="ach-item ${un ? 'unlocked' : ''}"><div class="ach-icon">${a.icon}</div><div class="ach-name">${a.name}</div></div>`;
  }).join('');
}

function renderNavTabs() {
  const tabs = [{ id: 'home', label: '🏠 Главная' }, { id: 'gym', label: '🏋️ Речевой Зал' }, { id: 'games', label: '🎲 Словарь и Игры' }];
  document.getElementById('navTabs').innerHTML = tabs.map(t => `<button class="tab-btn ${state.activeTab === t.id ? 'active' : ''}" onclick="switchTab('${t.id}')">${t.label}</button>`).join('');
}

function switchTab(id) {
  state.activeTab = id;
  saveState();
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.getElementById(`sec-${id}`).classList.add('active');
  renderNavTabs();
}

function renderDailySummary() {
  const items = [
    { done: state.twisterDoneToday, label: 'Скороговорки дня' },
    { done: state.completedGymIds.length >= 3, label: `Упражнения Зала (${state.completedGymIds.length})` },
    { done: state.improvDoneToday, label: 'Бредогенерация 1,5 мин' },
    { done: state.jackFullCompleted, label: `Дом Джека (${state.jackCompletedSteps.length}/9)` }
  ];
  const d = items.filter(i => i.done).length, pct = Math.round(d / items.length * 100);
  const ring = document.getElementById('dailyRing');
  if (ring) {
    ring.style.background = `conic-gradient(var(--success) ${pct}%,#1e293b ${pct}%)`;
    document.getElementById('dailyRingText').textContent = `${pct}%`;
  }
  const b = document.getElementById('dailyCountBadge');
  if (b) b.textContent = `${d} / ${items.length}`;
  const l = document.getElementById('dailySummaryList');
  if (l) l.innerHTML = items.map(i => `<div>${i.done ? '✅' : '⬜'} ${i.label}</div>`).join('');
  if (d === items.length && !state.dailyBonusGiven) {
    state.dailyBonusGiven = true;
    addXP(50, 'Бонус за день');
  }
}

function saveToken() {
  const val = document.getElementById('tokenInput').value.trim();
  if (!val) { showToast('Введите токен', true); return; }
  state.apiToken = val;
  localStorage.setItem('slovodel_apify_token', val);
  showToast('✅ Токен сохранен!');
  if (state.gameSub === 'facts') loadNextFact();
}

function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `slovodel_save_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
}

function importData(e) {
  const f = e.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = ev => {
    try {
      state = { ...state, ...JSON.parse(ev.target.result) };
      saveState();
      initUI();
      showToast('Загружено!');
    } catch (err) {
      showToast('Ошибка', true);
    }
  };
  r.readAsText(f);
}
