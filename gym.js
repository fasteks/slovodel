function renderGym() {
  const box = document.getElementById('gymList');
  const items = [];
  GYM_EXERCISES.forEach(ex => {
    const done = state.completedGymIds.includes(ex.id);
    let extra = '';
    if (ex.timer) extra = `<div style="font-size:1.3rem;font-weight:800;margin-bottom:8px" id="gt_${ex.id}">${fmt(ex.timer)}</div>`;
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
  btn.style.display = 'none';
  gymTimers[id] = { left: total };
  gymTimers[id].int = setInterval(() => {
    gymTimers[id].left--;
    disp.textContent = fmt(gymTimers[id].left);
    if (gymTimers[id].left <= 0) {
      clearInterval(gymTimers[id].int);
      gymTimers[id] = null;
      playBeep();
      disp.textContent = '00:00';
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

function renderTwister() {
  document.getElementById('twisterText').textContent = TWISTERS[state.twisterIndex];
  const b = document.getElementById('twisterDoneBtn');
  if (state.twisterDoneToday) { b.textContent = '✅ Выполнено'; b.disabled = true; } else { b.textContent = '✅ Отработал чисто (+20 XP)'; b.disabled = false; }
  document.getElementById('twisterBox').className = 'twister-box' + (state.twisterDoneToday ? ' done' : '');
}

function nextTwister() { state.twisterIndex = (state.twisterIndex + 1) % TWISTERS.length; state.twisterDoneToday = false; saveState(); renderTwister(); }
function completeTwister() { if (state.twisterDoneToday) return; state.twisterDoneToday = true; addXP(20, 'Скороговорка'); renderTwister(); renderDailySummary(); }
