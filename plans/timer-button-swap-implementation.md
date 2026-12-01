# Timer/Button Swap Implementation Plan

## Overview
Implement a consistent timer/button interaction pattern across all exercises:
- Timer is hidden initially
- Start button is shown initially
- On start: Start button hides, Timer shows
- On timer end: Timer hides, "End" button shows
- Never show both timer and start button simultaneously

## Files to Modify

### 1. styles.css (COMPLETED)
- ✅ Added `.hidden { display: none !important; }` class

### 2. gym.js
**Changes needed:**

#### A. Update `renderTwister()` function (lines 55-68)
```javascript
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
    else { b.textContent = '✅ Отработал чисто (+30 XP)'; b.disabled = false; }
  }
  const box = document.getElementById('twisterBox');
  if (box) box.className = 'twister-box' + (state.twisterDoneToday ? ' done' : '');
}
```

#### B. Update `toggleTwisterTimer()` function (lines 74-91)
```javascript
function toggleTwisterTimer() {
  if (twisterTimerInt) return;
  unlockAudio();
  twisterLeft = 60;
  const disp = document.getElementById('twisterTimerDisplay');
  const btn = document.getElementById('twisterStartBtn');
  const endBtn = document.getElementById('twisterEndBtn');

  if (btn) btn.classList.add('hidden');
  if (disp) disp.classList.remove('hidden');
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
```

#### C. Update `renderGym()` function (line 124)
Change the timer button HTML to include an "End" button:
```javascript
buttons = `<div class="timer-row"><span class="timer-disp hidden" id="gt_${ex.id}">${fmt(ex.timer)}</span><button class="btn btn-sm btn-start" id="gtb_${ex.id}" onclick="toggleGymTimer(${ex.id},${ex.timer})" ${done ? 'disabled' : ''}>▶ Старт</button><button class="btn btn-sm btn-outline hidden" id="gte_${ex.id}" disabled>Конец</button></div><button class="btn btn-success btn-sm btn-full" style="margin-top:8px" ${done ? 'disabled' : ''} onclick="completeGym(${ex.id},${ex.xp})">${done ? '✅ Выполнено' : '✅ Сделал'}</button>`;
```

#### D. Update `toggleGymTimer()` function (lines 148-164)
```javascript
function toggleGymTimer(id, total) {
  if (gymTimers[id]) return;
  unlockAudio();
  const btn = document.getElementById(`gtb_${id}`), disp = document.getElementById(`gt_${id}`), endBtn = document.getElementById(`gte_${id}`);

  if (btn) btn.classList.add('hidden');
  if (disp) disp.classList.remove('hidden');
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
```

### 3. games.js (Croc game)
**Changes needed:**

#### A. Update `renderCroc()` function (lines 306-314)
```javascript
function renderCroc() {
  const word = CROC_CARDS[state.crocIndex];
  document.getElementById('crocWord').textContent = word;
  const taboo = [word.substring(0, 3) + "...", "слово", "объяснять", "понятие"];
  document.getElementById('crocTaboo').textContent = `🚫 ${taboo.join(', ')}`;
  document.getElementById('crocTimer').textContent = '01:00'; crocSeconds = 60;
  if (crocInt) { clearInterval(crocInt); crocInt = null; }
  
  const disp = document.getElementById('crocTimer');
  const btn = document.getElementById('crocStartBtn');
  const endBtn = document.getElementById('crocEndBtn');

  if (disp) disp.classList.add('hidden');
  if (btn) btn.classList.remove('hidden');
  if (endBtn) endBtn.classList.add('hidden');
}
```

#### B. Update `toggleCrocTimer()` function (lines 316-330)
```javascript
function toggleCrocTimer() {
  const btn = document.getElementById('crocStartBtn');
  const disp = document.getElementById('crocTimer');
  const endBtn = document.getElementById('crocEndBtn');

  if (crocInt) { 
    clearInterval(crocInt); 
    crocInt = null; 
    btn.textContent = 'Старт';
    if (disp) disp.classList.add('hidden');
    if (btn) btn.classList.remove('hidden');
    if (endBtn) endBtn.classList.add('hidden');
    return;
  }
  
  btn.textContent = 'Пауза';
  if (disp) disp.classList.remove('hidden');
  if (endBtn) endBtn.classList.remove('hidden');
  
  crocInt = setInterval(() => {
    crocSeconds--;
    if (disp) disp.textContent = fmt(crocSeconds);
    if (crocSeconds <= 0) {
      clearInterval(crocInt);
      crocInt = null;
      playBeep();
      if (disp) disp.classList.add('hidden');
      if (endBtn) endBtn.classList.remove('hidden');
      btn.textContent = 'Время!';
    }
  }, 1000);
}
```

### 4. index.html
**Changes needed:**

#### A. Update Twister section (lines 56-59)
```html
<div style="display:flex;justify-content:center;align-items:center;gap:14px;margin:14px 0 10px">
  <span id="twisterTimerDisplay" class="hidden" style="font-size:1.6rem;font-weight:800;font-variant-numeric:tabular-nums;min-width:64px;text-align:center">01:00</span>
  <button class="btn btn-sm btn-start" id="twisterStartBtn" onclick="toggleTwisterTimer()">▶ Старт</button>
  <button class="btn btn-sm btn-outline hidden" id="twisterEndBtn" disabled>Конец</button>
</div>
```

#### B. Update Croc section (lines 157-160)
```html
<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">
  <div style="font-size:1.6rem;font-weight:800;font-variant-numeric:tabular-nums" id="crocTimer" class="hidden">01:00</div>
  <div style="display:flex;gap:8px;align-items:center">
    <button class="btn btn-sm" id="crocStartBtn" onclick="toggleCrocTimer()">Старт</button>
    <button class="btn btn-sm btn-outline hidden" id="crocEndBtn" disabled>Конец</button>
  </div>
</div>
```

### 5. data.js
**Changes needed:**

#### A. Reorder GYM_EXERCISES array (lines 42-55)
Move "Бредогенерация" (id: 16, improv) to be the last exercise after pencil exercise:
```javascript
const GYM_EXERCISES = [
  { id: 1, cat: 'articulation', title: '1. Уколы языком в щеки', desc: 'Поочередно упираться кончиком языка в правую и левую щеку по 10 раз.', xp: 15 },
  { id: 3, cat: 'articulation', title: '2. Круговые движения языком', desc: 'Рот закрыт. По внешней поверхности зубов 10 раз по часовой и 10 против.', xp: 15 },
  { id: 2, cat: 'articulation', title: '3. Неспешный переход Q → X', desc: 'Плавно и четко произносите связку «Кью → Икс» 60 секунд.', xp: 15, timer: 60 },
  { id: 4, cat: 'breath', title: '4. Выдох с зевком «Ааа»', desc: 'Глубокий вдох, на выдохе зевок со звуком «Ааа», живот к хребту.', xp: 20, timer: 180 },
  { id: 5, cat: 'breath', title: '5. Мычание «Ммм»', desc: 'Губы сомкнуты, зубы разомкнуты. Длинный выдох «Ммм» с вибрацией.', xp: 15, timer: 180 },
  { id: 6, cat: 'breath', title: '6. Выдох «С» с улыбкой', desc: 'Широкая улыбка, плотный выдох «С-с-с» по 3–4 сек.', xp: 15, timer: 180 },
  { id: 7, cat: 'breath', title: '7. Толчки «Ф»', desc: 'Резкие короткие «Ф!», живот импульсом к хребту.', xp: 15, timer: 180 },
  { id: 8, cat: 'articulation', title: '8. Манерное выговаривание', desc: 'Театрально четко проговаривайте слова из набора.', xp: 20, manner: true },
  { id: 12, cat: 'breath', title: '9. Резонансное жужжание', desc: 'Жужжание на «н, л, м, жм, зм» с резонансом в груди.', xp: 20, timer: 180 },
  { id: 13, cat: 'breath', title: '10. Язык наружу «ха-хэ»', desc: 'Язык высунут, звонко «ха-хэ» без шепота.', xp: 20 },
  { id: 9, cat: 'articulation', title: '12. Текст с карандашом', desc: 'Карандаш между зубов, читать текст. Затем сброс «бр-бр» и чисто без карандаша.', xp: 25, pencil: true },
  { id: 16, cat: 'improv', title: '11. Бредогенерация', desc: 'Активно жестикулируя, говорите на случайную абсурдную тему — без остановок, на ходу!', xp: 30, timer: 90, improv: true }
];
```

## Implementation Steps

1. ✅ Add `.hidden` class to styles.css
2. Update gym.js:
   - Modify renderTwister() to initialize timer as hidden
   - Modify toggleTwisterTimer() to show/hide timer and end button
   - Modify renderGym() to include end button in timer exercises
   - Modify toggleGymTimer() to show/hide timer and end button
3. Update games.js:
   - Modify renderCroc() to initialize timer as hidden
   - Modify toggleCrocTimer() to show/hide timer and end button
4. Update index.html:
   - Add end button to Twister section
   - Add end button to Croc section
5. Update data.js:
   - Reorder GYM_EXERCISES to move "Бредогенерация" to the end
6. Test all timer-based exercises to ensure consistency

## Testing Checklist

- [ ] Twister: Start button shows, timer hidden → Start → Timer shows, start hidden → Timer ends → End button shows
- [ ] Gym exercises with timers (2, 4, 5, 6, 7, 9): Same pattern as Twister
- [ ] Croc: Start button shows, timer hidden → Start → Timer shows, start hidden → Timer ends → End button shows
- [ ] Improv exercise (Бредогенерация): No timer, just topic display
- [ ] Pencil exercise: No timer, just text display
- [ ] All exercises show correct state (never both timer and start button)
- [ ] Completed exercises remain disabled
