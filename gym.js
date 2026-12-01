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
  const disp = document.getElementById('twisterTimerDisplay');
  const btn = document.getElementById('twisterStartBtn');
  const endBtn = document.getElementById('twisterEndBtn');
  if (disp) disp.classList.add('hidden');
  if (btn) btn.classList.remove('hidden');
  if (endBtn) endBtn.classList.add('hidden');

  const b = document.getElementById('twisterDoneBtn');
  if (b) {
    if (state.twisterDoneToday) { b.textContent = '✅ Выполнено'; b.disabled = true; }
    else { b.textContent = '✅ Сделал'; b.disabled = false; }
  }
  const badge = document.getElementById('twisterBadge');
  if (badge) {
    if (state.twisterDoneToday) {
      badge.textContent = 'Выполнено'; badge.className = 'badge badge-done';
    } else {
      badge.textContent = '+30 XP'; badge.className = 'badge badge-xp';
    }
  }
  const box = document.getElementById('twisterBox');
  if (box) box.className = 'card ' + (state.twisterDoneToday ? 'done' : 'available');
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
  const endBtn = document.getElementById('twisterEndBtn');
  if (btn) btn.classList.add('hidden');
  if (disp) { disp.textContent = fmt(twisterLeft); disp.classList.remove('hidden'); }
  if (endBtn) endBtn.classList.add('hidden');

  twisterTimerInt = setInterval(() => {
    twisterLeft--;
    if (disp) disp.textContent = fmt(twisterLeft);
    if (twisterLeft <= 0) {
      clearInterval(twisterTimerInt);
      twisterTimerInt = null;
      playBeepLoud();
      if (disp) disp.classList.add('hidden');
      if (endBtn) endBtn.classList.remove('hidden');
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
  const lastBox = document.getElementById('gymLast');
  const items = [];
  const lastItems = [];
  GYM_EXERCISES.forEach(ex => {
    const done = state.completedGymIds.includes(ex.id);
    let extra = '';
    if (ex.timer && !ex.improv) extra = '';
    if (ex.improv) {
      const topic = getRandomAbsurdTopic();
      extra = `<div style="background:#0b1120;padding:10px;border-radius:10px;margin-bottom:8px;font-size:.9rem"><b style="color:var(--accent)">Тема:</b> ${topic}</div>`;
    }
    if (ex.pencil) extra += `<div class="jack-verse" style="font-size:.85rem" id="pencilBox">${PENCIL_TEXTS[state.pencilIdx]}</div>`;
    if (ex.manner) {
      const dailyWords = getDailyMannerWords(state.mannerIdx);
      extra += `<div style="background:#0b1120;padding:10px;border-radius:10px;margin-bottom:8px;font-weight:600" id="mannerBox">${dailyWords.join(', ')}</div>`;
    }
    let buttons = '';
    if (ex.timer) {
      buttons = `<div class="timer-row"><span class="timer-disp hidden" id="gt_${ex.id}">${fmt(ex.timer)}</span></div><div class="btn-row-half"><button class="btn btn-sm btn-start" id="gtb_${ex.id}" onclick="toggleGymTimer(${ex.id},${ex.timer})" ${done ? 'disabled' : ''}>▶ Старт</button><button class="btn btn-success btn-sm" ${done ? 'disabled' : ''} onclick="completeGym(${ex.id},${ex.xp})">${done ? '✅ Выполнено' : '✅ Сделал'}</button><button class="btn btn-sm btn-outline hidden" id="gte_${ex.id}" disabled>Конец</button></div>`;
    } else {
      buttons = `<button class="btn ${done ? 'btn-outline' : 'btn-success'} btn-sm btn-full" ${done ? 'disabled' : ''} onclick="completeGym(${ex.id},${ex.xp})">${done ? '✅ Выполнено' : '✅ Сделал'}</button>`;
    }
    const html = `<div class="card ${done ? 'done' : 'available'}"><div class="card-header"><div class="card-title">${ex.title}</div><span class="badge ${done ? 'badge-done' : 'badge-xp'}">${done ? 'Выполнено' : '+' + ex.xp + ' XP'}</span></div><p style="font-size:.88rem;color:var(--muted);margin-bottom:10px">${ex.desc}</p>${extra}${buttons}</div>`;
    if (ex.improv) {
      lastItems.push({ done, html });
    } else {
      items.push({ done, html });
    }
  });
  const done = state.jackFullCompleted, step = state.jackCompletedSteps.length;
  items.push({
    done,
    html: `<div class="card ${done ? 'done' : 'available'}"><div class="card-header"><div class="card-title">12. 🫁 Дом Джека</div><span class="badge ${done ? 'badge-done' : 'badge-xp'}">${done ? 'Выполнено' : step + '/9'}</span></div><p style="font-size:.88rem;color:var(--muted);margin-bottom:10px">Читайте стихотворение на одном выдохе, проходя ступень за ступенью.</p>${done ? `<p style="font-size:.88rem;color:var(--muted)">Все 9 ступеней пройдены. <a href="#" onclick="resetJack();return false;" style="color:var(--accent)">Пройти заново</a></p>` : `<div class="jack-dots">${JACK_VERSES.map((_, i) => `<div class="jack-dot ${state.jackCompletedSteps.includes(i) ? 'done' : (i === step ? 'current' : 'locked')}">${i + 1}</div>`).join('')}</div><div class="jack-verse">${JACK_VERSES[step].replace(/\n/g, '<br>')}</div><button class="btn btn-success btn-sm btn-full" onclick="completeJackStep(${step})">✅ Сделал на одном выдохе${step === 8 ? ' • Завершить (+150 XP)' : ''}</button>`}</div>`
  });
  // Выполненные задания «тонут» в конец своего блока, невыполненные — сверху.
  const sinkDone = (a, b) => (a.done === b.done ? 0 : (a.done ? 1 : -1));
  items.sort(sinkDone);
  lastItems.sort(sinkDone);
  box.innerHTML = items.map(i => i.html).join('');
  if (lastBox) lastBox.innerHTML = lastItems.map(i => i.html).join('');
}

function fmt(s) {
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

const gymTimers = {};

function toggleGymTimer(id, total) {
  if (gymTimers[id]) return;
  unlockAudio();
  const btn = document.getElementById(`gtb_${id}`), disp = document.getElementById(`gt_${id}`), endBtn = document.getElementById(`gte_${id}`);
  if (btn) btn.classList.add('hidden');
  if (disp) { disp.textContent = fmt(total); disp.classList.remove('hidden'); }
  if (endBtn) endBtn.classList.add('hidden');
  gymTimers[id] = { left: total };
  gymTimers[id].int = setInterval(() => {
    gymTimers[id].left--;
    if (disp) disp.textContent = fmt(gymTimers[id].left);
    if (gymTimers[id].left <= 0) {
      clearInterval(gymTimers[id].int);
      gymTimers[id] = null;
      playBeepLoud();
      if (disp) disp.classList.add('hidden');
      if (endBtn) endBtn.classList.remove('hidden');
    }
  }, 1000);
}

function nextManner() { state.mannerIdx = (state.mannerIdx + 1) % Math.max(1, mannerPoolSize()); saveState(); renderGym(); }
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
    state.jackDate = todayStr();
    addXP(150, 'Дом Джека!');
  } else {
    saveState();
    showToast(`Ступень ${idx + 1}/9`);
  }
  renderGym();
  renderDailySummary();
}

function resetJack() { state.jackCompletedSteps = []; state.jackFullCompleted = false; state.jackDate = todayStr(); saveState(); renderGym(); }

// ─── Громкий бип при завершении таймера ──────────────────────────────────────
function playBeepLoud() {
  try {
    unlockAudio();
    const ctx = sharedAudioCtx;
    if (!ctx) return;
    // Один короткий громкий «пиу» в конце таймера
    const o = ctx.createOscillator(), g = ctx.createGain();
    const t = ctx.currentTime;
    o.type = 'sine';
    o.frequency.setValueAtTime(1800, t);
    o.frequency.exponentialRampToValueAtTime(600, t + 0.18);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.8, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(t);
    o.stop(t + 0.22);
  } catch (e) {}
}
