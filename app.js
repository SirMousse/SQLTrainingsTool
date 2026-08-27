/* ============================================================
   NULLZEIT SYSTEMS: app.js
   Fortschritt (localStorage), Quiz-Engine, kleine UI-Helfer
   ============================================================ */

const NZ_KEY = 'nullzeit_sql_progress_v1';
const NZ_LEVELS = ['grundlagen', 'select', 'dml', 'aggregat', 'joins', 'subqueries', 'endpruefung'];

function nzGetProgress() {
  try {
    const raw = localStorage.getItem(NZ_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) { return {}; }
}

function nzSetLevelDone(levelId) {
  const p = nzGetProgress();
  p[levelId] = true;
  localStorage.setItem(NZ_KEY, JSON.stringify(p));
}

function nzIsLevelDone(levelId) {
  return !!nzGetProgress()[levelId];
}

function nzIsUnlocked(levelId) {
  const idx = NZ_LEVELS.indexOf(levelId);
  if (idx <= 0) return true;
  const prev = NZ_LEVELS[idx - 1];
  return nzIsLevelDone(prev);
}

function nzProgressCount() {
  const p = nzGetProgress();
  return NZ_LEVELS.filter(l => p[l]).length;
}

// Kleine Kopfzeile mit Fortschrittsbalken auf allen Seiten außer index
function nzRenderTopbar(currentLevelId) {
  const el = document.getElementById('nz-topbar');
  if (!el) return;
  const done = nzProgressCount();
  const total = NZ_LEVELS.length;
  const pct = Math.round((done / total) * 100);
  el.innerHTML = `
    <a class="brand" href="index.html">NULLZEIT<span class="dot">_</span>SYSTEMS <span class="dim" style="color:var(--text-faint);font-weight:400;">// Trainingsterminal</span></a>
    <div class="progress-mini">
      <span>ZUGRIFF ${done}/${total}</span>
      <span class="bar"><span style="width:${pct}%"></span></span>
    </div>`;
}

// Fisher-Yates Shuffle
function nzShuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function nzPick(arr, n) {
  return nzShuffle(arr).slice(0, Math.min(n, arr.length));
}

/**
 * Rendert ein Quiz in ein Container-Element.
 * pool: [{q, options:[...], correct: index, explain}]
 * opts: { count, passRatio, levelId, onPass }
 */
function nzRenderQuiz(containerId, pool, opts) {
  const container = document.getElementById(containerId);
  if (!container) return;
  const count = opts.count || Math.min(5, pool.length);
  const passRatio = opts.passRatio || 0.8;
  const questions = nzPick(pool, count);
  let answered = 0;
  let correctCount = 0;

  const qHtml = questions.map((item, qi) => {
    const optOrder = nzShuffle(item.options.map((text, i) => ({ text, isCorrect: i === item.correct })));
    const optsHtml = optOrder.map((o, oi) => `<button class="quiz-opt" data-qi="${qi}" data-correct="${o.isCorrect}">${o.text}</button>`).join('');
    return `<div class="quiz-q" data-qindex="${qi}">
      <div class="qtext">${qi + 1}. ${item.q}</div>
      <div class="quiz-opts">${optsHtml}</div>
      <div class="quiz-explain" id="${containerId}-explain-${qi}">${item.explain || ''}</div>
    </div>`;
  }).join('');

  container.innerHTML = `<div id="${containerId}-questions">${qHtml}</div>
    <div id="${containerId}-result"></div>`;

  container.querySelectorAll('.quiz-opt').forEach(btn => {
    btn.addEventListener('click', () => {
      const qi = btn.dataset.qi;
      const group = container.querySelectorAll(`.quiz-opt[data-qi="${qi}"]`);
      const isCorrect = btn.dataset.correct === 'true';
      group.forEach(b => {
        b.disabled = true;
        if (b.dataset.correct === 'true') b.classList.add('correct');
      });
      if (!isCorrect) btn.classList.add('wrong');
      document.getElementById(`${containerId}-explain-${qi}`).classList.add('show');
      answered++;
      if (isCorrect) correctCount++;
      if (answered === questions.length) {
        nzShowQuizResult(containerId, correctCount, questions.length, passRatio, opts.levelId, opts.onPass);
      }
    });
  });
}

function nzShowQuizResult(containerId, correct, total, passRatio, levelId, onPass) {
  const pct = correct / total;
  const passed = pct >= passRatio;
  const resultEl = document.getElementById(`${containerId}-result`);
  const pctDisplay = Math.round(pct * 100);
  if (passed && levelId) nzSetLevelDone(levelId);
  resultEl.innerHTML = `
    <div class="quiz-result ${passed ? 'pass' : 'fail'}">
      <div class="score">${correct} / ${total}</div>
      <p>${passed
        ? '&gt; ZUGRIFF GEWÄHRT: Level erfolgreich abgeschlossen.'
        : `&gt; ZUGRIFF VERWEIGERT: mindestens ${Math.round(passRatio * 100)}% nötig. Nochmal versuchen.`}</p>
      ${passed
        ? (onPass ? `<button class="btn primary" onclick="${onPass}">Weiter &rarr;</button>` : '')
        : `<button class="btn" onclick="location.reload()">Erneut versuchen</button>`}
    </div>`;
  resultEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// Rendert eine Liste von Wahr/Falsch-Fakten mit Aufdeck-Buttons
// facts: [{ text, wahr: bool, erklaerung }]
function nzRenderFactcheck(containerId, facts) {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.innerHTML = facts.map((f, i) => `
    <div style="margin-bottom:0.8rem;">
      <button class="btn small factcheck-btn" data-idx="${i}" style="width:100%; text-align:left;">${f.text}</button>
      <div class="quiz-explain" id="${containerId}-ans-${i}">${f.wahr ? 'WAHR: ' : 'FALSCH: '}${f.erklaerung}</div>
    </div>`).join('');
  el.querySelectorAll('.factcheck-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const i = btn.dataset.idx;
      const f = facts[i];
      document.getElementById(`${containerId}-ans-${i}`).classList.add('show');
      btn.disabled = true;
      btn.style.borderColor = f.wahr ? 'var(--ok)' : 'var(--danger)';
      btn.style.color = f.wahr ? 'var(--ok)' : 'var(--danger)';
    });
  });
}

// Typewriter-Effekt für Terminal-Intros
function nzTypewrite(elId, lines, speed = 18, cb) {
  const el = document.getElementById(elId);
  if (!el) { if (cb) cb(); return; }
  el.innerHTML = '';
  let li = 0, ci = 0;
  function step() {
    if (li >= lines.length) {
      if (cb) cb();
      return;
    }
    const lineEl = el.children[li] || (() => {
      const d = document.createElement('div');
      el.appendChild(d);
      return d;
    })();
    const full = lines[li];
    if (ci <= full.length) {
      lineEl.innerHTML = full.slice(0, ci) + '<span class="cursor-blink"></span>';
      ci++;
      setTimeout(step, speed);
    } else {
      lineEl.innerHTML = full;
      li++; ci = 0;
      setTimeout(step, speed * 6);
    }
  }
  step();
}
