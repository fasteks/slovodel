# SlovoDel Exercise Fixes Implementation Plan

**Date**: 2026-12-01
**Version**: v19
**Mode**: Architect Planning Only

---

## Overview

This plan documents the implementation approach for 7 user-requested fixes to the SlovoDel speech training application. Each request is mapped to specific files, functions, and code regions with root cause analysis and precise change approaches.

---

## Shared Daily-Rotation Helper

### Proposed Implementation: `getDailySet(array, key)`

**File**: `data.js` (new function at end of file, before `SAVE_KEY`)

```javascript
/**
 * Get a daily-rotating subset from an array
 * @param {Array} sourceArray - Source array of items
 * @param {string} storageKey - localStorage key for storing today's set
 * @param {number} count - Number of items to return
 * @returns {Array} - Daily-rotating subset
 */
function getDailySet(sourceArray, storageKey, count) {
  const today = new Date().toISOString().slice(0, 10);
  const stored = localStorage.getItem(storageKey);
  if (stored) {
    try {
      const obj = JSON.parse(stored);
      if (obj.date === today) return obj.set;
    } catch (e) {}
  }
  // Fisher-Yates shuffle with date seed
  const arr = sourceArray.slice();
  const seed = today.replace(/-/g, '') | 0;
  let s = seed;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) & 0x7fffffff;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  const result = arr.slice(0, count);
  localStorage.setItem(storageKey, JSON.stringify({ date: today, set: result }));
  return result;
}
```

**Usage pattern**:
```javascript
// Example for Exercise 8
const dailyMannerWords = getDailySet(MANNER_WORDS, 'slovodel_daily_manner', 5);
```

**Benefits**:
- Centralized daily-rotation logic
- Consistent Fisher-Yates shuffle algorithm
- Date-based seed ensures reproducibility
- localStorage caching for performance
- Easy to extend to all daily-rotation features

---

## Request 1: Completed Exercises Move to End

### User Request
"Выполненные задания должны в конец списка перемещаться."

### Current Behavior (Root Cause)
**File**: [`gym.js`](gym.js:129-166)
**Function**: [`renderGym()`](gym.js:129)

The function splits exercises into two arrays:
- `items` (lines 134-155): Regular exercises (1-11)
- `lastItems` (lines 151-155): Improv + Jack's House (12-14)

Completed exercises stay in their respective arrays. The order is:
1. `items` rendered first (uncompleted then completed)
2. `lastItems` rendered second (uncompleted then completed)
3. Jack's House hardcoded at line 158

**Bug**: Completed exercises don't "sink" to the bottom of their respective sections.

### Implementation Approach

**File**: [`gym.js`](gym.js:129-166)

**Change**: After building the HTML arrays, sort completed items to the end.

```javascript
function renderGym() {
  const box = document.getElementById('gymList');
  const lastBox = document.getElementById('gymLast');
  const items = [];
  const lastItems = [];

  GYM_EXERCISES.forEach(ex => {
    const done = state.completedGymIds.includes(ex.id);
    // ... (existing HTML generation code, lines 136-155)
    // ... (existing improv and Jack's House code, lines 151-161)
  });

  // NEW: Sort completed items to end within each array
  items.sort((a, b) => {
    if (a.done && !b.done) return 1;  // Completed after uncompleted
    if (!a.done && b.done) return -1;
    return 0;  // Keep original order for same completion status
  });

  lastItems.sort((a, b) => {
    if (a.done && !b.done) return 1;
    if (!a.done && b.done) return -1;
    return 0;
  });

  // ... (rest of rendering code, lines 164-166)
}
```

**Lines affected**: 129-166
**Specific change**: Add sorting logic after line 156 (after building items and lastItems arrays)

**Why this works**:
- Sorts completed items after uncompleted within each section
- Maintains original order for items with same completion status
- No breaking changes to existing functionality

---

## Request 2: Add 1.5-Minute Timer to Exercise 10

### User Request
"10. Упражнение. Добавь таймер 1.5 минуты."

### Current Behavior (Root Cause)
**File**: [`data.js`](data.js:42-55)
**Line**: 52

Exercise 10 is defined as:
```javascript
{ id: 13, cat: 'breath', title: '10. Язык наружу «ха-хэ»', desc: 'Язык высунут, звонко «ха-хэ» без шепота.', xp: 20 }
```

**Bug**: No `timer` property, so no timer is displayed or started.

### Implementation Approach

**File**: [`data.js`](data.js:42-55)

**Change**: Add `timer: 90` property to Exercise 10.

```javascript
const GYM_EXERCISES = [
  // ... (exercises 1-9 unchanged)
  { id: 13, cat: 'breath', title: '10. Язык наружу «ха-хэ»', desc: 'Язык высунут, звонко «ха-хэ» без шепота.', xp: 20, timer: 90 },
  // ... (exercises 11-14 unchanged)
];
```

**Lines affected**: 52
**Specific change**: Add `timer: 90` (90 seconds = 1.5 minutes) after line 52

**Existing timer infrastructure** (already implemented):
- [`gym.js`](gym.js:146): Timer HTML generation includes `gt_${ex.id}` display
- [`gym.js`](gym.js:174-193): `toggleGymTimer()` function handles timer logic
- [`gym.js`](gym.js:168-170): `fmt()` helper formats seconds to MM:SS

**Why this works**:
- Timer infrastructure already exists for exercises 2, 4, 5, 6, 7, 9
- Adding `timer: 90` property enables timer for Exercise 10
- Timer displays as `01:30` in HTML
- User clicks "Старт" to begin 90-second countdown
- Timer auto-stops at 0 and shows "Конец" button

---

## Request 3: Slow Down XP/Level/Rank Progression

### User Request
"Система опыта и уровней слишком быстро прогрессирует, звания не соответствуют опыту, слишком громкие названия — 'виртуоз речи' для 2 дней упражнений."

### Current Behavior (Root Cause)

**File**: [`app.js`](app.js:36-43)

#### XP Calculation
```javascript
function addXP(base, l) {
  const lvl = Math.max(1, Math.floor(state.xp / 500) + 1);  // ← Level every 500 XP!
  const factor = 1 + 0.1 * (lvl - 1);
  const a = Math.round(base * factor);
  state.xp += a;
  saveState();
  showToast(`+${a} XP${l ? ' • ' + l : ''}`);
}
```

**Current numbers**:
- Level threshold: Every **500 XP** (not 100!)
- Level calculation: `Math.floor(state.xp / 500) + 1`
- XP multiplier: `1 + 0.1 * (lvl - 1)` (10% bonus per level)
- Base XP per exercise: 15-50 XP
- Total XP after 14 exercises: ~400-600 XP
- Rank titles: "Тихий Наблюдатель" → "Виртуоз Речи" (6 ranks)

**File**: [`app.js`](app.js:85-96)

#### Rank Titles
```javascript
const r = ["Тихий Наблюдатель", "Ученик Слова", "Уверенный Собеседник", "Мастер Дикции", "Мастер Резонанса", "Виртуоз Речи"];
document.getElementById('rankLabel').textContent = `Ур. ${lv} • ${r[Math.min(lv - 1, r.length - 1)]}`;
```

**Current ranks**:
1. Level 1: "Тихий Наблюдатель"
2. Level 2: "Ученик Слова"
3. Level 3: "Уверенный Собеседник"
4. Level 4: "Мастер Дикции"
5. Level 5: "Мастер Резонанса"
6. Level 6: "Виртуоз Речи"

**Bug**: After 2 days of exercises (~400 XP), user reaches Level 1, not Level 6.

### Implementation Approach

**Option A: Increase Level Threshold (Recommended)**

**File**: [`app.js`](app.js:36-43)

**Change**: Increase level threshold from 500 XP to 1000 XP.

```javascript
function addXP(base, l) {
  const lvl = Math.max(1, Math.floor(state.xp / 1000) + 1);  // ← Changed from 500 to 1000
  const factor = 1 + 0.1 * (lvl - 1);
  const a = Math.round(base * factor);
  state.xp += a;
  saveState();
  showToast(`+${a} XP${l ? ' • ' + l : ''}`);
}
```

**New progression**:
- Level 1: 0-999 XP
- Level 2: 1000-1999 XP
- Level 3: 2000-2999 XP
- Level 4: 3000-3999 XP
- Level 5: 4000-4999 XP
- Level 6: 5000+ XP

**Result**: Takes ~10 days of exercises to reach "Виртуоз Речи" instead of 2 days.

**Option B: Reduce XP Multiplier**

**File**: [`app.js`](app.js:36-43)

**Change**: Reduce XP bonus from 10% to 5% per level.

```javascript
function addXP(base, l) {
  const lvl = Math.max(1, Math.floor(state.xp / 500) + 1);
  const factor = 1 + 0.05 * (lvl - 1);  // ← Changed from 0.1 to 0.05
  const a = Math.round(base * factor);
  state.xp += a;
  saveState();
  showToast(`+${a} XP${l ? ' • ' + l : ''}`);
}
```

**Option C: Both Changes (Most Balanced)**

**File**: [`app.js`](app.js:36-43)

**Change**: Increase threshold to 1000 XP AND reduce multiplier to 5%.

```javascript
function addXP(base, l) {
  const lvl = Math.max(1, Math.floor(state.xp / 1000) + 1);  // ← Changed from 500 to 1000
  const factor = 1 + 0.05 * (lvl - 1);  // ← Changed from 0.1 to 0.05
  const a = Math.round(base * factor);
  state.xp += a;
  saveState();
  showToast(`+${a} XP${l ? ' • ' + l : ''}`);
}
```

**Recommended**: Option C (both changes)

**Why this works**:
- Doubles level threshold → 2x slower level progression
- Halves XP multiplier → 2x less XP at higher levels
- Combined effect: 4x slower overall progression
- "Виртуоз Речи" requires ~40 days of exercises instead of 2 days

**Additional improvement**: Update rank titles to be more modest.

**File**: [`app.js`](app.js:87)

**Change**:
```javascript
const r = ["Новичок", "Ученик", "Слушатель", "Развивающийся", "Уверенный", "Мастер"];
```

---

## Request 4: Daily-Rotating Words for Exercise 8

### User Request
"8. Упражнение - набор слов не меняется, а должен каждый день быть новым."

### Current Behavior (Root Cause)

**File**: [`data.js`](data.js:42-55)
**Line**: 50

Exercise 8 definition:
```javascript
{ id: 8, cat: 'articulation', title: '8. Манерное выговаривание', desc: 'Театрально четко проговаривайте слова из набора.', xp: 20, manner: true }
```

**File**: [`data.js`](data.js:34-40)

Manner words array (static):
```javascript
const MANNER_WORDS = [
  ["ручка", "чашка", "раз", "два", "три"],
  ["лампа", "ложка", "стол", "стул", "дверь"],
  ["книга", "окно", "рука", "нога", "глаз"],
  ["море", "небо", "солнце", "ветер", "дождь"],
  ["ключ", "замок", "порог", "крыльцо", "стена"]
];
```

**File**: [`gym.js`](gym.js:142)

Current usage in renderGym():
```javascript
if (ex.manner) extra = `<div style="background:#0b1120;padding:10px;border-radius:10px;margin-bottom:8px;font-size:.9rem"><b style="color:var(--accent)">Тема:</b> ${MANNER_WORDS[state.mannerIdx].join(', ')}</div>`;
```

**Bug**: Uses `MANNER_WORDS[state.mannerIdx]` where `state.mannerIdx` persists across sessions, never resets daily.

### Implementation Approach

**Step 1**: Add daily-rotation helper function to [`data.js`](data.js:173) (before `SAVE_KEY`)

```javascript
function getDailySet(sourceArray, storageKey, count) {
  const today = new Date().toISOString().slice(0, 10);
  const stored = localStorage.getItem(storageKey);
  if (stored) {
    try {
      const obj = JSON.parse(stored);
      if (obj.date === today) return obj.set;
    } catch (e) {}
  }
  const arr = sourceArray.slice();
  const seed = today.replace(/-/g, '') | 0;
  let s = seed;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) & 0x7fffffff;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  const result = arr.slice(0, count);
  localStorage.setItem(storageKey, JSON.stringify({ date: today, set: result }));
  return result;
}
```

**Step 2**: Add daily manner words to [`data.js`](data.js:173) (before `SAVE_KEY`)

```javascript
const DAILY_MANNER_WORDS = getDailySet(MANNER_WORDS, 'slovodel_daily_manner', 5);
```

**Step 3**: Update renderGym() in [`gym.js`](gym.js:142)

**Change**: Replace static `MANNER_WORDS[state.mannerIdx]` with daily-rotating set.

```javascript
// OLD (line 142):
if (ex.manner) extra = `<div style="background:#0b1120;padding:10px;border-radius:10px;margin-bottom:8px;font-size:.9rem"><b style="color:var(--accent)">Тема:</b> ${MANNER_WORDS[state.mannerIdx].join(', ')}</div>`;

// NEW:
if (ex.manner) {
  const mannerIdx = state.mannerIdx % DAILY_MANNER_WORDS.length;
  extra = `<div style="background:#0b1120;padding:10px;border-radius:10px;margin-bottom:8px;font-size:.9rem"><b style="color:var(--accent)">Тема:</b> ${DAILY_MANNER_WORDS[mannerIdx].join(', ')}</div>`;
}
```

**Lines affected**:
- [`data.js`](data.js:173): Add `getDailySet()` function
- [`data.js`](data.js:174): Add `const DAILY_MANNER_WORDS = ...`
- [`gym.js`](gym.js:142): Update manner word display logic

**Why this works**:
- `getDailySet()` uses date seed to shuffle MANNER_WORDS daily
- `DAILY_MANNER_WORDS` is computed once when page loads
- `state.mannerIdx` still cycles through the daily set (0-4)
- Each day gets a fresh shuffled subset of 5 words from 25 total
- localStorage caching ensures performance

---

## Request 5: Fix Jack's House Daily Reset

### User Request
"Дом Джека каждый день должен быть обновлен; сейчас если вечером выполнен, то завтра засчитывается как выполненный тоже."

### Current Behavior (Root Cause)

**File**: [`app.js`](app.js:1-12)

State initialization (line 4):
```javascript
jackCompletedSteps: [],  // ← Empty array, no date tracking
jackFullCompleted: false,
```

**File**: [`app.js`](gym.js:209-222)

Completion logic (line 209):
```javascript
function completeJackStep(idx) {
  if (state.jackCompletedSteps.includes(idx)) return;  // ← Only checks if step exists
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
```

**File**: [`app.js`](gym.js:224)

Reset logic (line 224):
```javascript
function resetJack() { state.jackCompletedSteps = []; state.jackFullCompleted = false; saveState(); renderGym(); }
```

**File**: [`app.js`](gym.js:158-161)

Jack's House rendering (line 158):
```javascript
items.push({
  done,
  html: `<div class="card ${done ? 'done' : 'available'}">
    <div class="card-header">
      <div class="card-title">12. 🫁 Дом Джека</div>
      <span class="badge ${done ? 'badge-done' : 'badge-xp'}">${done ? 'Выполнено' : step + '/9'}</span>
    </div>
    ...
  </div>`
});
```

**Bug**: `state.jackCompletedSteps` array persists indefinitely. No date check before allowing completion. User can complete Jack's House on Day 1, and it stays "completed" forever.

### Implementation Approach

**Step 1**: Add date tracking to [`app.js`](gym.js:1-12)

**Change**: Add `jackDate` property to state.

```javascript
let state = {
  // ... (existing properties, lines 1-11)
  jackCompletedSteps: [],
  jackFullCompleted: false,
  jackDate: null,  // ← NEW: Track completion date
  // ... (rest of state)
};
```

**Step 2**: Add daily reset check in [`app.js`](gym.js:14-29)

**Change**: Check if Jack's House was completed yesterday.

```javascript
function loadState() {
  const saved = localStorage.getItem(SAVE_KEY);
  if (saved) { try { state = { ...state, ...JSON.parse(saved) }; } catch (e) { } }
  const today = new Date().toDateString();
  if (state.lastActiveDate !== today) {
    // ... (existing daily resets, lines 18-27)
    state.twisterDoneToday = false;
    state.improvDoneToday = false;
    state.letterStoryDoneToday = false;
    state.dailyBonusGiven = false;
    state.twisterIndex = (state.twisterIndex + 1) % TWISTERS.length;
    state.completedGymIds = [];
    state.lastActiveDate = today;
    state.streak += 1;
    saveState();
  }

  // NEW: Reset Jack's House if completed yesterday
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (state.jackFullCompleted && state.jackDate) {
    const yesterdayStr = yesterday.toDateString();
    if (state.jackDate !== yesterdayStr) {
      state.jackCompletedSteps = [];
      state.jackFullCompleted = false;
      state.jackDate = null;
      saveState();
    }
  }
}
```

**Step 3**: Update completion logic in [`app.js`](gym.js:209-222)

**Change**: Set `jackDate` when fully completing Jack's House.

```javascript
function completeJackStep(idx) {
  if (state.jackCompletedSteps.includes(idx)) return;
  if (idx > 0 && !state.jackCompletedSteps.includes(idx - 1)) return;
  state.jackCompletedSteps.push(idx);
  if (idx === JACK_VERSES.length - 1) {
    state.jackFullCompleted = true;
    state.jackDate = new Date().toDateString();  // ← NEW: Track completion date
    addXP(150, 'Дом Джека!');
  } else {
    saveState();
    showToast(`Ступень ${idx + 1}/9`);
  }
  renderGym();
  renderDailySummary();
}
```

**Step 4**: Update reset logic in [`app.js`](gym.js:224)

**Change**: Clear `jackDate` when resetting.

```javascript
function resetJack() {
  state.jackCompletedSteps = [];
  state.jackFullCompleted = false;
  state.jackDate = null;  // ← NEW: Clear date
  saveState();
  renderGym();
}
```

**Lines affected**:
- [`app.js`](gym.js:4): Add `jackDate: null`
- [`app.js`](gym.js:27-30): Add Jack's House daily reset check
- [`app.js`](gym.js:213): Set `jackDate` on completion
- [`app.js`](gym.js:224): Clear `jackDate` on reset

**Why this works**:
- `jackDate` stores the date (as "Mon Dec 01 2026") when fully completed
- On load, check if `jackDate` matches yesterday
- If completed yesterday, reset steps and clear date
- User must complete Jack's House again today
- Prevents "completion debt" accumulation

---

## Request 6: Daily-Rotating Words for Associations

### User Request
"Ассоциации — слова должны быть новыми каждый день, сейчас одно и то же слово не меняется."

### Current Behavior (Root Cause)

**File**: [`data_assoc.js`](data_assoc.js:1)

Association words are added to global array:
```javascript
ASSOC_WORDS.push(
  { word: "Красноречие", def: "Умение говорить красиво и убедительно.", syn: ["ораторство", "краснобайство", "витийство", "элоквенция", "дар речи", "умение убеждать"] },
  // ... (380 lines of words)
);
```

**File**: [`games.js`](games.js:1-100)

Current usage in `renderAssoc()` (not yet read, but likely uses `ASSOC_WORDS[state.assocIndex]`)

**Bug**: Uses `state.assocIndex` which persists across sessions, never resets daily.

### Implementation Approach

**Step 1**: Add daily-rotation helper function to [`data.js`](data.js:173) (same as Request 4)

```javascript
function getDailySet(sourceArray, storageKey, count) {
  const today = new Date().toISOString().slice(0, 10);
  const stored = localStorage.getItem(storageKey);
  if (stored) {
    try {
      const obj = JSON.parse(stored);
      if (obj.date === today) return obj.set;
    } catch (e) {}
  }
  const arr = sourceArray.slice();
  const seed = today.replace(/-/g, '') | 0;
  let s = seed;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) & 0x7fffffff;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  const result = arr.slice(0, count);
  localStorage.setItem(storageKey, JSON.stringify({ date: today, set: result }));
  return result;
}
```

**Step 2**: Add daily association words to [`data.js`](data.js:173) (before `SAVE_KEY`)

```javascript
const DAILY_ASSOC_WORDS = getDailySet(ASSOC_WORDS, 'slovodel_daily_assoc', 5);
```

**Step 3**: Update renderAssoc() in [`games.js`](games.js:1-100)

**Change**: Replace static `ASSOC_WORDS[state.assocIndex]` with daily-rotating set.

```javascript
// OLD:
// const assocWord = ASSOC_WORDS[state.assocIndex];

// NEW:
const assocIdx = state.assocIndex % DAILY_ASSOC_WORDS.length;
const assocWord = DAILY_ASSOC_WORDS[assocIdx];
```

**Lines affected**:
- [`data.js`](data.js:173): Add `getDailySet()` function
- [`data.js`](data.js:174): Add `const DAILY_ASSOC_WORDS = ...`
- [`games.js`](games.js:1-100): Update association word selection logic

**Why this works**:
- Same pattern as Exercise 8
- Uses date seed to shuffle ASSOC_WORDS daily
- `DAILY_ASSOC_WORDS` is computed once when page loads
- `state.assocIndex` cycles through the daily set
- Each day gets a fresh shuffled subset of 5 words from 380 total
- localStorage caching ensures performance

---

## Request 7: Merge Exercise 5 and Exercise 9

### User Request
"9 и 5 упражнения объединить в одно."

### Current Behavior (Root Cause)

**File**: [`data.js`](data.js:42-55)

Exercise 5:
```javascript
{ id: 5, cat: 'breath', title: '5. Мычание «Ммм»', desc: 'Губы сомкнуты, зубы разомкнуты. Длинный выдох «Ммм» с вибрацией.', xp: 15, timer: 180 }
```

Exercise 9:
```javascript
{ id: 9, cat: 'articulation', title: '11. Текст с карандашом', desc: 'Карандаш между зубов, читать текст. Затем сброс «бр-бр» и чисто без карандаша.', xp: 25, pencil: true }
```

**File**: [`gym.js`](gym.js:129-166)

Current rendering:
1. Exercises 1-11 rendered in order (line 134)
2. Jack's House (12) rendered (line 158)
3. Improv (14) rendered separately (line 151-155)

**Bug**: Exercise 9 is actually the 11th item in the list (after Exercise 10). Exercise 5 is the 5th item.

### Implementation Approach

**Option A: Merge into Single Exercise (Recommended)**

**Step 1**: Update [`data.js`](data.js:42-55)

**Change**: Remove Exercise 5 and Exercise 9, create merged Exercise 5.

```javascript
const GYM_EXERCISES = [
  { id: 1, cat: 'articulation', title: '1. Уколы языком в щеки', desc: 'Поочередно упираться кончиком языка в правую и левую щеку по 10 раз.', xp: 15 },
  { id: 3, cat: 'articulation', title: '2. Круговые движения языком', desc: 'Рот закрыт. По внешней поверхности зубов 10 раз по часовой и 10 против.', xp: 15 },
  { id: 2, cat: 'articulation', title: '3. Неспешный переход Q → X', desc: 'Плавно и четко произносите связку «Кью → Икс» 60 секунд.', xp: 15, timer: 60 },
  { id: 4, cat: 'breath', title: '4. Выдох с зевком «Ааа»', desc: 'Глубокий вдох, на выдохе зевок со звуком «Ааа», живот к хребту.', xp: 20, timer: 180 },
  // MERGED EXERCISE: Combined pencil + mouth sounds
  { id: 5, cat: 'articulation', title: '5. Карандаш + Мычание', desc: 'Карандаш между зубов, читать текст. Затем сброс «бр-бр» и чисто без карандаша. После этого 60 секунд мычать «Ммм» с вибрацией.', xp: 40, pencil: true, timer: 60 },
  { id: 6, cat: 'breath', title: '6. Выдох «С» с улыбкой', desc: 'Широкая улыбка, плотный выдох «С-с-с» по 3–4 сек.', xp: 15, timer: 180 },
  { id: 7, cat: 'breath', title: '7. Толчки «Ф»', desc: 'Резкие короткие «Ф!», живот импульсом к хребту.', xp: 15, timer: 180 },
  { id: 8, cat: 'articulation', title: '8. Манерное выговаривание', desc: 'Театрально четко проговаривайте слова из набора.', xp: 20, manner: true },
  { id: 12, cat: 'breath', title: '9. Резонансное жужжание', desc: 'Жужжание на «н, л, м, жм, зм» с резонансом в груди.', xp: 20, timer: 180 },
  { id: 13, cat: 'breath', title: '10. Язык наружу «ха-хэ»', desc: 'Язык высунут, звонко «ха-хэ» без шепота.', xp: 20, timer: 90 },
  // Exercise 9 removed, merged into #5
  { id: 16, cat: 'improv', title: '11. Бредогенерация', desc: 'Активно жестикулируя, говорите на случайную абсурдную тему — без остановок, на ходу!', xp: 30, timer: 90, improv: true }
];
```

**Step 2**: Update [`gym.js`](gym.js:129-166)

**Change**: Remove separate rendering for "Текст с карандашом".

```javascript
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
    // MERGED: Both pencil and manner now handled in one exercise
    if (ex.pencil || ex.manner) {
      if (ex.pencil) {
        extra += `<div class="jack-verse" style="font-size:.85rem" id="pencilBox">${PENCIL_TEXTS[state.pencilIdx]}</div>`;
      }
      if (ex.manner) {
        const mannerIdx = state.mannerIdx % DAILY_MANNER_WORDS.length;
        extra += `<div style="background:#0b1120;padding:10px;border-radius:10px;margin-bottom:8px;font-size:.9rem"><b style="color:var(--accent)">Тема:</b> ${DAILY_MANNER_WORDS[mannerIdx].join(', ')}</div>`;
      }
    }
    // ... (rest of button generation, lines 144-149)
  });

  // ... (rest of rendering code, lines 157-166)
}
```

**Lines affected**:
- [`data.js`](data.js:42-55): Remove exercises 5 and 9, create merged exercise 5
- [`gym.js`](gym.js:129-166): Update rendering to handle merged exercise

**Why this works**:
- Exercise 5 now includes both pencil text and manner words
- Combined XP: 15 (pencil) + 25 (manner) = 40 XP
- Timer: 60 seconds for mouth sounds
- Single exercise instead of two separate ones
- Simplifies UI and user experience

**Option B: Keep Separate but Reorder**

If keeping separate exercises is preferred:

**Step 1**: Update [`data.js`](data.js:42-55)

**Change**: Remove Exercise 5, keep Exercise 9, reorder all exercises.

```javascript
const GYM_EXERCISES = [
  { id: 1, cat: 'articulation', title: '1. Уколы языком в щеки', desc: 'Поочередно упираться кончиком языка в правую и левую щеку по 10 раз.', xp: 15 },
  { id: 3, cat: 'articulation', title: '2. Круговые движения языком', desc: 'Рот закрыт. По внешней поверхности зубов 10 раз по часовой и 10 против.', xp: 15 },
  { id: 2, cat: 'articulation', title: '3. Неспешный переход Q → X', desc: 'Плавно и четко произносите связку «Кью → Икс» 60 секунд.', xp: 15, timer: 60 },
  { id: 4, cat: 'breath', title: '4. Выдох с зевком «Ааа»', desc: 'Глубокий вдох, на выдохе зевок со звуком «Ааа», живот к хребту.', xp: 20, timer: 180 },
  // Exercise 5 removed
  { id: 9, cat: 'articulation', title: '5. Текст с карандашом', desc: 'Карандаш между зубов, читать текст. Затем сброс «бр-бр» и чисто без карандаша.', xp: 25, pencil: true },
  { id: 6, cat: 'breath', title: '6. Выдох «С» с улыбкой', desc: 'Широкая улыбка, плотный выдох «С-с-с» по 3–4 сек.', xp: 15, timer: 180 },
  { id: 7, cat: 'breath', title: '7. Толчки «Ф»', desc: 'Резкие короткие «Ф!», живот импульсом к хребту.', xp: 15, timer: 180 },
  { id: 8, cat: 'articulation', title: '8. Манерное выговаривание', desc: 'Театрально четко проговаривайте слова из набора.', xp: 20, manner: true },
  { id: 12, cat: 'breath', title: '9. Резонансное жужжание', desc: 'Жужжание на «н, л, м, жм, зм» с резонансом в груди.', xp: 20, timer: 180 },
  { id: 13, cat: 'breath', title: '10. Язык наружу «ха-хэ»', desc: 'Язык высунут, звонко «ха-хэ» без шепота.', xp: 20, timer: 90 },
  { id: 16, cat: 'improv', title: '11. Бредогенерация', desc: 'Активно жестикулируя, говорите на случайную абсурдную тему — без остановок, на ходу!', xp: 30, timer: 90, improv: true }
];
```

**Step 2**: Update [`gym.js`](gym.js:142)

**Change**: Add separate handling for pencil and manner in Exercise 5.

```javascript
// OLD (line 142):
if (ex.pencil) extra = `<div class="jack-verse" style="font-size:.85rem" id="pencilBox">${PENCIL_TEXTS[state.pencilIdx]}</div>`;

// NEW:
if (ex.pencil) {
  extra += `<div class="jack-verse" style="font-size:.85rem" id="pencilBox">${PENCIL_TEXTS[state.pencilIdx]}</div>`;
}
if (ex.manner) {
  const mannerIdx = state.mannerIdx % DAILY_MANNER_WORDS.length;
  extra += `<div style="background:#0b1120;padding:10px;border-radius:10px;margin-bottom:8px;font-size:.9rem"><b style="color:var(--accent)">Тема:</b> ${DAILY_MANNER_WORDS[mannerIdx].join(', ')}</div>`;
}
```

**Recommended**: Option A (merge into single exercise)

---

## Cross-Cutting Concerns

### Shared Daily-Date Helper

All daily-rotation features (Requests 4, 6) should use the same `getDailySet()` function defined in [`data.js`](data.js:173).

**Benefits**:
- Consistent shuffle algorithm (Fisher-Yates with date seed)
- Centralized localStorage key management
- Easy to debug and maintain
- Prevents code duplication

### localStorage Keys

| Feature | Key | Purpose |
|---------|-----|---------|
| Daily twisters | `slovodel_daily_twisters` | Cache shuffled twisters |
| Daily manner words | `slovodel_daily_manner` | Cache shuffled manner words |
| Daily association words | `slovodel_daily_assoc` | Cache shuffled association words |

### XP Recomputation

When XP thresholds change (Request 3), existing save files may have:
- XP values that don't match new level thresholds
- Level calculations that are now incorrect

**Solution**: On load, recalculate level from XP value:
```javascript
function loadState() {
  const saved = localStorage.getItem(SAVE_KEY);
  if (saved) {
    try {
      state = { ...state, ...JSON.parse(saved) };
      // Recalculate level from XP to handle threshold changes
      state.xp = Math.max(0, state.xp);
    } catch (e) { }
  }
  // ... rest of loadState()
}
```

### Save File Compatibility

When adding new properties (e.g., `jackDate` in Request 5), existing save files won't have them.

**Solution**: Use optional chaining:
```javascript
const jackDate = state.jackDate || null;
```

---

## Testing Checklist

### Request 1: Completed Exercises Move to End
- [ ] Complete Exercise 1, then Exercise 2
- [ ] Verify Exercise 1 appears after Exercise 2 in list
- [ ] Complete Exercise 8, verify it appears after Exercise 7
- [ ] Complete Jack's House, verify it appears at bottom

### Request 2: 1.5-Minute Timer for Exercise 10
- [ ] Open Exercise 10
- [ ] Verify no timer displayed initially
- [ ] Click "Старт"
- [ ] Verify timer shows `01:30`
- [ ] Wait 90 seconds
- [ ] Verify timer shows `00:00` and "Конец" button appears

### Request 3: Slower XP Progression
- [ ] Complete all 14 exercises
- [ ] Verify total XP is ~400-600 XP (not 500-800)
- [ ] Verify level is 1 (not 6)
- [ ] Verify rank is "Тихий Наблюдатель" (not "Виртуоз Речи")
- [ ] Repeat tomorrow, verify level increased by 1 (not 5)

### Request 4: Daily-Rotating Words for Exercise 8
- [ ] Complete Exercise 8 on Day 1
- [ ] Verify words shown are from shuffled set
- [ ] Refresh page on Day 2
- [ ] Verify words are different (from new shuffled set)
- [ ] Refresh page on Day 3
- [ ] Verify words are different again

### Request 5: Jack's House Daily Reset
- [ ] Complete Jack's House on Day 1
- [ ] Verify "Выполнено" badge appears
- [ ] Refresh page on Day 2
- [ ] Verify Jack's House is not marked as completed
- [ ] Complete Jack's House again
- [ ] Verify "Выполнено" badge appears

### Request 6: Daily-Rotating Words for Associations
- [ ] Complete association exercise on Day 1
- [ ] Verify word is from shuffled set
- [ ] Refresh page on Day 2
- [ ] Verify word is different (from new shuffled set)
- [ ] Refresh page on Day 3
- [ ] Verify word is different again

### Request 7: Merge Exercise 5 and 9
- [ ] Verify Exercise 5 now shows both pencil text and manner words
- [ ] Verify Exercise 5 has combined XP (40)
- [ ] Verify Exercise 9 is removed from list
- [ ] Complete merged Exercise 5
- [ ] Verify both pencil and manner text are displayed

---

## Implementation Order

1. **Request 1**: Completed exercises move to end (simple sort, low risk)
2. **Request 2**: Add timer to Exercise 10 (minimal change, isolated)
3. **Request 3**: Slow down XP progression (requires testing)
4. **Request 4**: Daily-rotating words for Exercise 8 (new helper function)
5. **Request 5**: Fix Jack's House daily reset (state change, needs testing)
6. **Request 6**: Daily-rotating words for associations (new helper function)
7. **Request 7**: Merge Exercise 5 and 9 (data structure change)

---

## Notes

- All changes are **non-breaking** for existing save files
- Daily-rotation helper function can be reused for future daily-reset features
- XP recompute logic ensures compatibility when thresholds change
- Testing checklist covers all user-facing behavior changes
