function switchGameSub(sub, btn) {
  state.gameSub = sub; saveState();
  document.querySelectorAll('#sec-games .game-tab-btn').forEach(c => c.classList.remove('active'));
  btn.classList.add('active');
  document.querySelectorAll('.subgame').forEach(g => g.style.display = 'none');
  document.getElementById(`game-${sub}`).style.display = 'block';
  if (sub === 'reverse' && document.getElementById('revText').textContent === '...') loadNextReverse();
  if (sub === 'facts' && document.getElementById('factsText').textContent === '...') loadNextFact();
  if (sub === 'retell' && document.getElementById('retellText').textContent === 'Загрузка...') loadNextRetell();
}

// --- ВИКИПЕДИЯ (УГАДАЙ) ---
let revHintStep = 0;
let revRevealed = new Set();

async function loadNextReverse() {
  const tBox = document.getElementById('revText');
  tBox.textContent = 'Загрузка интересной статьи...';
  revHintStep = 0;
  revRevealed = new Set();
  document.getElementById('revFeedback').textContent = '';
  document.getElementById('revDefinition').textContent = '';
  document.getElementById('revInput').value = '';
  document.getElementById('revCheckBtn').style.display = 'inline-flex';

  try {
    const url = 'https://ru.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=categorymembers&gcmtitle=Категория:Избранные_статьи&gcmlimit=1&prop=extracts|pageimages&exintro=1&explaintext=1&pithumbsize=400&redirects=1';
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    const data = await res.json();

    if (data.query && data.query.pages) {
      const pageId = Object.keys(data.query.pages)[0];
      const page = data.query.pages[pageId];

      if (page.extract && page.title) {
        state.currentWikiTitle = page.title;
        state.currentWikiExtract = page.extract;

        let text = page.extract.replace(new RegExp(page.title, 'gi'), '***');
        tBox.textContent = text;
        return;
      }
    }
    throw new Error('Пустая статья');
  } catch (e) {
    console.log("Wikipedia API offline/blocked, using offline fallback", e);
    const item = WIKI_FALLBACKS[Math.floor(Math.random() * WIKI_FALLBACKS.length)];
    state.currentWikiTitle = item.title;
    state.currentWikiExtract = item.extract;
    let text = item.extract.replace(new RegExp(item.title, 'gi'), '***');
    tBox.textContent = text;
  }
}

// Дополнительная информация без дублирования названия статьи
function getReverseExtraInfo() {
  const title = state.currentWikiTitle || '';
  const extract = state.currentWikiExtract || '';
  const found = WIKI_FALLBACKS.find(w => w.title.toLowerCase() === title.toLowerCase());

  const parts = [];
  if (found && found.hint) parts.push('💡 ' + found.hint);

  if (extract) {
    const esc = title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    let extra = extract
      .replace(new RegExp(esc, 'gi'), ' ')
      .replace(/\s+/g, ' ')
      .replace(/^[\s—:,\-–]+/, '')
      .trim();
    if (extra && extra.toLowerCase() !== title.toLowerCase() && extra.length > 3) {
      parts.push('📖 ' + extra);
    }
  }
  return parts.join('\n\n');
}

function checkReverse() {
  const v = document.getElementById('revInput').value.trim().toLowerCase();
  const fb = document.getElementById('revFeedback');
  if (!v || !state.currentWikiTitle) return;

  if (v === state.currentWikiTitle.toLowerCase() || state.currentWikiTitle.toLowerCase().includes(v)) {
    fb.style.color = 'var(--success)';
    fb.textContent = `✅ Верно! ${state.currentWikiTitle}`;
    document.getElementById('revDefinition').textContent = getReverseExtraInfo();

    if (!state.completedReverse.includes(state.currentWikiTitle)) {
      state.completedReverse.push(state.currentWikiTitle);
      addXP(25, 'Угадай слово');
    }
    document.getElementById('revCheckBtn').style.display = 'none';
    saveState();
  } else {
    fb.style.color = 'var(--warning)';
    fb.textContent = '🤔 Попробуйте ещё раз или нажмите "Ответ".';
  }
}

function buildReverseMask(title, revealed) {
  return title
    .split(' ')
    .map((word, wordIdx, words) => {
      let offset = 0;
      for (let w = 0; w < wordIdx; w++) offset += words[w].length + 1;
      return Array.from(word, (ch, i) => (revealed.has(offset + i) ? ch : '_')).join(' ');
    })
    .join('   ');
}

function showRevHint() {
  if (!state.currentWikiTitle) return;
  const fb = document.getElementById('revFeedback');
  fb.style.color = 'var(--accent)';

  const title = state.currentWikiTitle;
  const letterIndices = [];
  for (let i = 0; i < title.length; i++) {
    if (title[i] !== ' ') letterIndices.push(i);
  }

  revHintStep++;
  let extraNote = '';

  if (revHintStep === 1) {
    if (letterIndices.length > 0) revRevealed.add(letterIndices[0]);
  } else if (revHintStep === 2) {
    // Открываем первые буквы остальных слов или последнюю букву, если слово одно
    const wordStarts = [0];
    for (let i = 1; i < title.length; i++) {
      if (title[i - 1] === ' ' && title[i] !== ' ') wordStarts.push(i);
    }
    const hiddenStarts = wordStarts.filter(idx => !revRevealed.has(idx));
    if (hiddenStarts.length > 0) {
      hiddenStarts.forEach(idx => revRevealed.add(idx));
      extraNote = 'Открыты первые буквы всех слов. ';
    } else if (letterIndices.length > 1) {
      revRevealed.add(letterIndices[letterIndices.length - 1]);
      extraNote = 'Открыта последняя буква. ';
    }
  } else {
    const unrevealed = letterIndices.filter(idx => !revRevealed.has(idx));
    if (unrevealed.length > 1) {
      const toOpen = Math.min(unrevealed.length > 10 ? 2 : 1, unrevealed.length - 1);
      for (let k = 0; k < toOpen; k++) {
        const pool = letterIndices.filter(idx => !revRevealed.has(idx));
        const pick = pool[Math.floor(Math.random() * pool.length)];
        revRevealed.add(pick);
      }
      extraNote = `Открыто букв: ${revRevealed.size} из ${letterIndices.length}. `;
    } else {
      extraNote = 'Открыты почти все буквы — осталась последняя! ';
    }
  }

  const found = WIKI_FALLBACKS.find(w => w.title.toLowerCase() === title.toLowerCase());
  const wordsCount = title.trim().split(/\s+/).length;
  const lengthInfo = wordsCount > 1
    ? `слов: ${wordsCount}, букв: ${letterIndices.length}`
    : `букв: ${letterIndices.length}`;

  let hintText = `💡 Подсказка #${revHintStep}: `;
  if (found && found.hint) {
    hintText += found.hint + ' ';
  }
  hintText += extraNote;
  hintText += `Начинается на «${title.charAt(0)}» (${lengthInfo}). Маска: ${buildReverseMask(title, revRevealed)}`;

  fb.textContent = hintText;
}

function showRevAnswer() {
  if (!state.currentWikiTitle) return;
  document.getElementById('revFeedback').style.color = 'var(--warning)';
  document.getElementById('revFeedback').textContent = `Ответ: ${state.currentWikiTitle}`;
  document.getElementById('revDefinition').textContent = getReverseExtraInfo();
  document.getElementById('revCheckBtn').style.display = 'none';
}

// --- ФАКТЫ ДЛЯ РАЗВИТИЯ ---
let currentFactIndex = null;

async function loadNextFact() {
  const tBox = document.getElementById('factsText');

  tBox.textContent = 'Загрузка познавательного факта...';

  if (currentFactIndex === null) {
    const dayOfYear = Math.floor((new Date() - new Date(new Date().getFullYear(), 0, 0)) / (1000 * 60 * 60 * 24));
    currentFactIndex = (dayOfYear + (state.completedFacts.length || 0)) % RANDOM_FACTS_FALLBACK.length;
  } else {
    currentFactIndex = (currentFactIndex + 1) % RANDOM_FACTS_FALLBACK.length;
  }
  const fallbackFact = RANDOM_FACTS_FALLBACK[currentFactIndex];

  setTimeout(() => {
    tBox.textContent = "💡 " + fallbackFact;
    document.getElementById('factsCheckBtn').style.display = 'inline-flex';
  }, 250);
}

function checkFact() {
  state.completedFacts.push(Date.now());
  addXP(20, 'Изучение факта');
  showToast('Факт изучен!');
  loadNextFact();
}

// --- АССОЦИАЦИИ ---
function renderAssocGrid() {
  const g = document.getElementById('assocGrid');
  g.innerHTML = Array.from({ length: 10 }, (_, i) => `<div class="assoc-field"><span class="assoc-num">${i + 1}</span><div class="input-wrap"><input type="text" id="assoc_${i}" placeholder="Ассоциация ${i + 1}"><button class="mic-btn" onclick="startMic('assoc_${i}',this)">🎤</button></div></div>`).join('');
  for (let i = 0; i < 10; i++) { document.getElementById(`assoc_${i}`).addEventListener('input', updateAssocCount); }
}

function updateAssocCount() {
  let n = 0;
  for (let i = 0; i < 10; i++) { if (document.getElementById(`assoc_${i}`).value.trim()) n++; }
  const c = document.getElementById('assocCount');
  if (n < 3) c.textContent = `${n} / 3 (мин.)`; else c.textContent = `${n} / 10 (готово)`;
}

function getCurrentAssocWord() {
  const set = getDailyAssocWords(state.assocIndex);
  if (!set.length) return { word: '—', def: '', syn: [] };
  return set[0];
}

function renderAssoc() {
  const w = getCurrentAssocWord();
  document.getElementById('assocWord').textContent = w.word;
  renderAssocGrid();
  updateAssocCount();
  document.getElementById('assocSynList').style.display = 'none';
  const btn = document.getElementById('assocSubmitBtn');
  if (btn) {
    const done = state.completedAssoc.includes(w.word);
    btn.disabled = done;
    btn.textContent = done ? '✅ Проверено' : 'Проверить';
  }
}

function nextAssoc() { state.assocIndex = (state.assocIndex + 1) % Math.max(1, assocPoolSize()); saveState(); renderAssoc(); }

function showAssocSynonyms() {
  const w = getCurrentAssocWord();
  const list = document.getElementById('assocSynList');
  list.innerHTML = `<b>Синонимы:</b> ${w.syn.join(', ')}<br><br><b>Определение:</b> ${w.def}`;
  list.style.display = 'block';
}

function submitAssoc() {
  const w = getCurrentAssocWord();
  // Проверка доступна только один раз к каждому слову
  if (state.completedAssoc.includes(w.word)) { showToast('Это слово уже проверено', true); return; }

  const words = [];
  for (let i = 0; i < 10; i++) {
    const val = document.getElementById(`assoc_${i}`).value.trim().toLowerCase();
    if (val) words.push(val);
  }
  if (words.length < 3) { showToast(`Введите хотя бы 3 ассоциации`, true); return; }

  let matches = 0;
  words.forEach(wUser => {
    if (w.syn.some(s => s.includes(wUser) || wUser.includes(s)) || w.def.toLowerCase().includes(wUser)) matches++;
  });

  showAssocSynonyms();
  const list = document.getElementById('assocSynList');
  list.innerHTML += `<br><br><b>Ваш результат:</b> Совпало ${matches} из ${words.length}.`;

  state.completedAssoc.push(w.word);
  const btn = document.getElementById('assocSubmitBtn');
  if (btn) { btn.disabled = true; btn.textContent = '✅ Проверено'; }

  if (matches >= 2) {
    addXP(30, 'Отлично!'); showToast('✅ Отлично! Вы хорошо знаете синонимы.', false);
  } else {
    addXP(15, 'Неплохо!'); showToast('👍 Хорошо, но есть куда расти.', false);
  }
  saveState();
}

// --- БУКВА ---
const LETTER_ALPHABET = "АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЩЭЮЯ";

// Буква дня: определяется датой, поэтому каждый день новая
function getDailyLetter() {
  const d = new Date();
  const start = new Date(d.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((d - start) / 86400000);
  return LETTER_ALPHABET[dayOfYear % LETTER_ALPHABET.length];
}

let currentLetter = null;

function renderLetter() {
  const tile = document.getElementById('targetLetter');
  if (tile && (!currentLetter || !tile.textContent)) {
    currentLetter = state.letterToday || getDailyLetter();
    tile.textContent = currentLetter;
  }
  const b = document.getElementById('letterSubmitBtn');
  if (state.letterStoryDoneToday) { b.textContent = '✅ Выполнено сегодня'; b.disabled = true; } else { b.textContent = '✅ Выполнил вслух (+35 XP)'; b.disabled = false; }
}

function randomLetter() {
  if (state.letterStoryDoneToday) return;
  const tile = document.getElementById('targetLetter');
  const prev = tile.textContent;
  if (LETTER_ALPHABET.length <= 1) return; // нечего менять
  // Случайная буква, не совпадающая с текущей (не по алфавиту)
  let next = prev, attempts = 0;
  do {
    next = LETTER_ALPHABET[Math.floor(Math.random() * LETTER_ALPHABET.length)];
    attempts++;
  } while (next === prev && attempts < 50);
  if (next === prev) {
    // Крайний случай: сдвигаем на одну, если ГСЧ не смог выбрать другую
    next = LETTER_ALPHABET[(LETTER_ALPHABET.indexOf(prev) + 1) % LETTER_ALPHABET.length];
  }
  currentLetter = next;
  state.letterToday = next;
  saveState();
  tile.textContent = next;
}

function submitLetterStory() {
  if (state.letterStoryDoneToday) return;
  state.letterStoryDoneToday = true;
  addXP(35, 'Рассказ на букву');
  renderLetter();
  renderDailySummary();
}

// --- ПЕРЕСКАЗ ---
async function loadNextRetell() {
  const box = document.getElementById('retellText');
  const img = document.getElementById('retellImage');
  box.textContent = 'Загрузка...';
  img.style.display = 'none';
  img.innerHTML = '';
  document.getElementById('toggleBlurBtn').style.display = 'none';

  let available = RETELL_BASE.filter((_, i) => !state.seenRetell.includes(i));
  if (available.length === 0) { state.seenRetell = []; available = RETELL_BASE; }

  const randomIdx = Math.floor(Math.random() * available.length);
  const baseItem = available[randomIdx];
  state.retellIndex = RETELL_BASE.indexOf(baseItem);

  document.getElementById('retellTitle').textContent = baseItem.title;
  box.textContent = baseItem.text;
  if (baseItem.img) {
    img.innerHTML = `<img src="${baseItem.img}" alt="Иллюстрация" onload="this.parentElement.style.display=''" onerror="this.parentElement.style.display='none'; this.parentElement.innerHTML='';">`;
  }

  box.classList.remove('blur-text');
  document.getElementById('toggleBlurBtn').style.display = 'inline-flex';
  document.getElementById('toggleBlurBtn').textContent = '🙈 Скрыть текст';
}

let retellBlurred = false;
function toggleRetellBlur() {
  retellBlurred = !retellBlurred;
  document.getElementById('retellText').classList.toggle('blur-text', retellBlurred);
  document.getElementById('toggleBlurBtn').textContent = retellBlurred ? '👁️ Показать' : '🙈 Скрыть';
}

function completeRetell() {
  if (!state.seenRetell.includes(state.retellIndex)) state.seenRetell.push(state.retellIndex);
  addXP(40, 'Пересказ');
  saveState();
  loadNextRetell();
}

// --- КРОКОДИЛ ---
let crocSeconds = 60, crocInt = null;
let lastNameTaboo = '';

// Пул слов-табу для объяснения; последний набор не должен повторяться
const CROC_TABOO_POOL = [
  "слово", "объяснять", "понятие", "называется", "это", "значит",
  "предмет", "вещь", "действие", "термин", "определение", "описание",
  "объект", "синоним", "ассоциация", "профессия", "прибор", "чувство",
  "состояние", "занятие", "название", "характеристика", "существо"
];

function buildCrocTaboo(word) {
  // Связанный с текущим словом запрет: его первые буквы
  const related = word.substring(0, Math.min(3, word.length)) + "...";
  let taboo;
  let attempts = 0;
  do {
    // Пул без самого загаданного слова
    const pool = CROC_TABOO_POOL.filter(w => w.toLowerCase() !== word.toLowerCase());
    // Перемешивание Фишера–Йетса
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    taboo = [related, ...pool.slice(0, 3)];
    attempts++;
  } while (taboo.join('|') === lastNameTaboo && attempts < 20);
  // Гарантия различия с предыдущим набором даже при малом пуле
  if (taboo.join('|') === lastNameTaboo && CROC_TABOO_POOL.length > 3) {
    taboo = [related, ...CROC_TABOO_POOL.slice(0, 3)];
  }
  lastNameTaboo = taboo.join('|');
  return taboo;
}

function renderCroc() {
  const word = CROC_CARDS[state.crocIndex];
  document.getElementById('crocWord').textContent = word;
  const taboo = buildCrocTaboo(word);
  document.getElementById('crocTaboo').textContent = `🚫 ${taboo.join(', ')}`;
  const disp = document.getElementById('crocTimer');
  const btn = document.getElementById('crocStartBtn');
  const endBtn = document.getElementById('crocEndBtn');
  const doneBtn = document.getElementById('crocDoneBtn');
  if (disp) { disp.textContent = '01:00'; disp.classList.add('hidden'); }
  if (btn) { btn.textContent = 'Старт'; btn.classList.remove('hidden'); }
  if (endBtn) endBtn.classList.add('hidden');
  // Кнопка «Объяснил» доступна только один раз к каждому слову
  const done = state.completedCroc.includes(word);
  if (doneBtn) { doneBtn.disabled = done; doneBtn.textContent = done ? '✅ Объяснено' : '✅ Объяснил'; }
  crocSeconds = 60;
  if (crocInt) { clearInterval(crocInt); crocInt = null; }
}

function toggleCrocTimer() {
  const btn = document.getElementById('crocStartBtn');
  const disp = document.getElementById('crocTimer');
  const endBtn = document.getElementById('crocEndBtn');
  if (crocInt) return;
  if (btn) btn.classList.add('hidden');
  if (disp) { disp.textContent = fmt(crocSeconds); disp.classList.remove('hidden'); }
  if (endBtn) endBtn.classList.add('hidden');
  crocInt = setInterval(() => {
    crocSeconds--;
    if (disp) disp.textContent = fmt(crocSeconds);
    if (crocSeconds <= 0) {
      clearInterval(crocInt);
      crocInt = null;
      playBeep();
      if (disp) disp.classList.add('hidden');
      if (endBtn) endBtn.classList.remove('hidden');
    }
  }, 1000);
}

function nextCroc() { state.crocIndex = (state.crocIndex + 1) % CROC_CARDS.length; saveState(); renderCroc(); }
function completeCroc() {
  const word = CROC_CARDS[state.crocIndex];
  // Объяснил доступно только один раз к каждому слову
  if (state.completedCroc.includes(word)) { showToast('Это слово уже засчитано', true); return; }
  state.completedCroc.push(word);
  addXP(25, 'Крокодил');
  saveState();
  nextCroc();
}

function startMic(targetId, btn) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { showToast('Микрофон не поддерживается', true); return; }
  const rec = new SR(); rec.lang = 'ru-RU'; rec.interimResults = false;
  btn.classList.add('recording');
  rec.onresult = e => {
    const txt = e.results[0][0].transcript;
    const el = document.getElementById(targetId);
    el.value = txt;
    if (el.id.startsWith('assoc_')) updateAssocCount();
  };
  rec.onend = () => btn.classList.remove('recording');
  rec.onerror = () => btn.classList.remove('recording');
  rec.start();
}
