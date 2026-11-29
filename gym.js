// ─── Абсурдные темы для бредогенерации ───────────────────────────────────────
const ABSURD_TOPICS = [
  "Почему коты боятся огурцов",
  "Как правильно жарить снег",
  "Инструкция по полёту на диване",
  "Права и обязанности левого носка",
  "Почему луна сделана из сыра",
  "Как научить облака считать",
  "Теория заговора холодильника",
  "Мировые рекорды по зеванию",
  "Дипломатия между табуретками",
  "Почему шнурки всегда развязываются не вовремя",
  "Технический регламент по жеванию жвачки",
  "Как черепахи завоёвывают мир",
  "Секреты успешного бурчания в животе",
  "Почему кактусы такие злые",
  "Загадочное исчезновение второго носка",
  "История отношений человека и сквозняка",
  "Научный подход к зависанию у холодильника",
  "Монолог помятой шляпы",
  "Права пикселя в эпоху 8K",
  "Как договориться с будильником",
  "Генеалогическое дерево пробки в тюбике зубной пасты",
  "Причины, по которым трамвай никогда не приходит вовремя",
  "Технология мытья кота без потерь",
  "Почему облака не падают — конспирология",
  "Манифест движения за права вилок"
];

// ─── Ежедневные скороговорки ──────────────────────────────────────────────────
let dailyTwisters = [];

function getDailyTwisters() {
  const today = new Date().toISOString().slice(0, 10);
  const stored = localStorage.getItem('slovodel_daily_twisters');
  if (stored) {
    try {
      const obj = JSON.parse(stored);
      if (obj.date === today) { dailyTwisters = obj.list; return; }
    } catch (e) {}
  }
  const arr = TWISTERS.slice();
  // Fisher-Yates shuffle с сид от даты
  const seed = today.replace(/-/g, '') | 0;
  let s = seed;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) & 0x7fffffff;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  dailyTwisters = arr.slice(0, 5);
  localStorage.setItem('slovodel_daily_twisters', JSON.stringify({ date: today, list: dailyTwisters }));
}

function renderTwister() {
  getDailyTwisters();
  const list = document.getElementById('twisterList');
  if (list) {
    list.innerHTML = dailyTwisters.map(t => `<li>${t}</li>`).join('');
  }
  const b = document.getElementById('twisterDoneBtn');
  if (b) {
    if (state.twisterDoneToday) { b.textContent = '✅ Выполнено'; b.disabled = true; }
    else { b.textContent = '✅ Отработал чисто (+30 XP)'; b.disabled = false; }
  }
  const box = document.getElementById('twisterBox');
  if (box) box.className = 'twister-box' + (state.twisterDoneToday ? ' done' : '');
}

// ─── Таймер скороговорок ──────────────────────────────────────────────────────
let twisterTimerInt = null;
let twisterLeft = 60;

function toggleTwisterTimer() {
  if (twisterTimerInt) return;
  unlockAudio();
  twisterLeft = 60;
  const disp = document.getElementById('twisterTimerDisplay');
  const btn = document.getElementById('twisterStartBtn');
  if (btn) btn.style.display = 'none';
  twisterTimerInt = setInterval(() => {
    twisterLeft--;
    if (disp) disp.textContent = fmt(twisterLeft);
    if (twisterLeft <= 0) {
      clearInterval(twisterTimerInt);
      twisterTimerInt = null;
      playBeepLoud();
      if (disp) disp.style.display = 'none';
    }
  }, 1000);
}

function completeTwister() {
  if (state.twisterDoneToday) return;
  if (twisterTimerInt) { clearInterval(twisterTimerInt); twisterTimerInt = null; }
  state.twisterDoneToday = true;
  addXP(30, 'Скороговорки');
  renderTwister();
  renderDailySummary();
}

// ─── Упражнения зала ──────────────────────────────────────────────────────────
function getRandomAbsurdTopic() {
  const today = new Date().toISOString().slice(0, 10);
  const seed = (today.replace(/-/g, '') | 0) % ABSURD_TOPICS.length;
  return ABSURD_TOPICS[seed];
}

function renderGym() {
  const box = document.getElementById('gymList');
  const items = [];
  GYM_EXERCISES.forEach(ex => {
    const done = state.completedGymIds.includes(ex.id);
    let extra = '';
    if (ex.timer && !ex.improv) extra = `<div style="font-size:1.3rem;font-weight:800;margin-bottom:8px" id="gt_${ex.id}">${fmt(ex.timer)}</div>`;
    if (ex.improv) {
      const topic = getRandomAbsurdTopic();
      extra = `<div style="font-size:1.3rem;font-weight:800;margin-bottom:8px" id="gt_${ex.id}">${fmt(ex.timer)}</div><div style="background:#0b1120;padding:10px;border-radius:10px;margin-bottom:8px;font-size:.9rem"><b style="color:var(--accent)">Тема:</b> ${topic}</div>`;
    }
    if (ex.manner) extra = `<div style="background:#0b1120;padding:10px;border-radius:10px;margin-bottom:8px;font-weight:600" id="mannerBox">${MANNER_WORDS[state.mannerIdx].join(', ')}</div><button class="btn btn-outline btn-sm" style="margin-bottom:8px" onclick="nextManner()">Другое ↻</button>`;
    if (ex.pencil) extra = `<div class="jack-verse" style="font-size:.85rem" id="pencilBox">${PENCIL_TEXTS[state.pencilIdx]}</div><button class="btn btn-outline btn-sm" style="margin-bottom:8px" onclick="nextPencil()">Другой текст ↻</button>`;
    let buttons = '';
    if (ex.timer) {
      buttons = `<div class="btn-row"><button class="btn btn-sm btn-start" id="gtb_${ex.id}" onclick="toggleGymTimer(${ex.id},${ex.timer})" ${done ? 'disabled' : ''}>Старт</button><button class="btn btn-success btn-sm btn-do" ${done ? 'disabled' : ''} onclick="completeGym(${ex.id},${ex.xp})">${done ? '✅ Выполнено' : '✅ Сделал'}</button></div>`;
    } else {
      buttons = `<button class="btn ${done ? 'btn-outline' : 'btn-success'} btn-sm btn-full" ${done ? 'disabled' : ''} onclick="completeGym(${ex.id},${ex.xp})">${done ? '✅ Выполнено' : '✅ Сделал'}</button>`;
    }
    items.push({
      done,
      html: `<div class="card ${done ? 'done' : 'available'}"><div class="card-header"><div class="card-title">${ex.title}</div><span class="badge ${done ? 'badge-done' : 'badge-xp'}">${done ? 'Выполнено' : '+' + ex.xp + ' XP'}</span></div><p style="font-size:.88rem;color:var(--muted);margin-bottom:10px">${ex.desc}</p>${extra}${buttons}</div>`
    });
  });
  const done = state.jackFullCompleted, step = state.jackCompletedSteps.length;
  items.push({
    done,
    html: `<div class="card ${done ? 'done' : 'available'}"><div class="card-header"><div class="card-title">🫁 Дом Джека</div><span class="badge ${done ? 'badge-done' : 'badge-xp'}">${done ? 'Выполнено' : step + '/9'}</span></div>${done ? `<p style="font-size:.88rem;color:var(--muted)">Все 9 ступеней пройдены. <a href="#" onclick="resetJack();return false;" style="color:var(--accent)">Пройти заново</a></p>` : `<div class="jack-dots">${JACK_VERSES.map((_, i) => `<div class="jack-dot ${state.jackCompletedSteps.includes(i) ? 'done' : (i === step ? 'current' : 'locked')}">${i + 1}</div>`).join('')}</div><div class="jack-verse">${JACK_VERSES[step].replace(/\n/g, '<br>')}</div><button class="btn btn-success btn-sm btn-full" onclick="completeJackStep(${step})">✅ Сделал на одном выдохе${step === 8 ? ' • Завершить (+150 XP)' : ''}</button>`}</div>`
  });
  items.sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0));
  box.innerHTML = items.map(i => i.html).join('');
}

function fmt(s) {
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

const gymTimers = {};

function toggleGymTimer(id, total) {
  if (gymTimers[id]) return;
  unlockAudio();
  const btn = document.getElementById(`gtb_${id}`), disp = document.getElementById(`gt_${id}`);
  if (btn) btn.style.display = 'none';
  gymTimers[id] = { left: total };
  gymTimers[id].int = setInterval(() => {
    gymTimers[id].left--;
    if (disp) disp.textContent = fmt(gymTimers[id].left);
    if (gymTimers[id].left <= 0) {
      clearInterval(gymTimers[id].int);
      gymTimers[id] = null;
      playBeepLoud();
      if (disp) disp.style.display = 'none';
    }
  }, 1000);
}

function nextManner() { state.mannerIdx = (state.mannerIdx + 1) % MANNER_WORDS.length; saveState(); renderGym(); }
function nextPencil() { state.pencilIdx = (state.pencilIdx + 1) % PENCIL_TEXTS.length; saveState(); renderGym(); }

function completeGym(id, xp) {
  if (gymTimers[id] && gymTimers[id].int) clearInterval(gymTimers[id].int);
  delete gymTimers[id];
  if (state.completedGymIds.includes(id)) return;
  state.completedGymIds.push(id);
  if (id === 16) state.improvDoneToday = true; // бредогенерация
  addXP(xp, 'Упражнение');
  renderGym();
  renderDailySummary();
}

function completeJackStep(idx) {
  if (state.jackCompletedSteps.includes(idx)) return;
  if (idx > 0 && !state.jackCompletedSteps.includes(idx - 1)) return;
  state.jackCompletedSteps.push(idx);
  if (idx === JACK_VERSES.length - 1) {
    state.jackFullCompleted = true;
    addXP(150, 'Дом Джека!');
  } else {
    saveState();
    showToast(`Ступень ${idx + 1}/9`);
  }
  renderGym();
  renderDailySummary();
}

function resetJack() { state.jackCompletedSteps = []; state.jackFullCompleted = false; saveState(); renderGym(); }

// ─── Громкий бип при завершении таймера ──────────────────────────────────────
function playBeepLoud() {
  try {
    unlockAudio();
    const ctx = sharedAudioCtx;
    if (!ctx) return;
    // Три коротких бипа
    [0, 0.4, 0.8].forEach(offset => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(880, ctx.currentTime + offset);
      o.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + offset + 0.15);
      g.gain.setValueAtTime(0.6, ctx.currentTime + offset);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.4);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(ctx.currentTime + offset);
      o.stop(ctx.currentTime + offset + 0.4);
    });
  } catch (e) {}
}
