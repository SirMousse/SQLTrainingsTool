/* ============================================================
   NULLZEIT SYSTEMS: Trainingsdatenbank "FIRMENSERVER"
   Schema + Seed-Daten, gemeinsam genutzt von allen Sandkästen
   ============================================================ */

const NZ_SCHEMA_SQL = `
CREATE TABLE abteilungen (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  standort TEXT NOT NULL
);

CREATE TABLE agenten (
  id INTEGER PRIMARY KEY,
  codename TEXT NOT NULL,
  abteilung_id INTEGER,
  rang TEXT NOT NULL,
  gehalt INTEGER NOT NULL,
  eintrittsjahr INTEGER NOT NULL,
  FOREIGN KEY (abteilung_id) REFERENCES abteilungen(id)
);

CREATE TABLE missionen (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  abteilung_id INTEGER,
  budget INTEGER NOT NULL,
  status TEXT NOT NULL,
  FOREIGN KEY (abteilung_id) REFERENCES abteilungen(id)
);

CREATE TABLE agenten_missionen (
  agent_id INTEGER NOT NULL,
  mission_id INTEGER NOT NULL,
  stunden INTEGER NOT NULL,
  FOREIGN KEY (agent_id) REFERENCES agenten(id),
  FOREIGN KEY (mission_id) REFERENCES missionen(id)
);
`;

const NZ_SEED_SQL = `
INSERT INTO abteilungen (id, name, standort) VALUES
  (1, 'Cyber-Aufklärung', 'Berlin'),
  (2, 'Kryptoanalyse', 'Zürich'),
  (3, 'Feldeinsatz', 'Lissabon');

INSERT INTO agenten (id, codename, abteilung_id, rang, gehalt, eintrittsjahr) VALUES
  (1, 'Falke',    1, 'Senior', 68000, 2018),
  (2, 'Wespe',    1, 'Junior', 41000, 2023),
  (3, 'Nachtigall',1,'Senior', 71000, 2016),
  (4, 'Skorpion', 2, 'Senior', 74000, 2015),
  (5, 'Distel',   2, 'Junior', 39500, 2024),
  (6, 'Rabe',     2, 'Mittel', 52000, 2020),
  (7, 'Luchs',    3, 'Senior', 69500, 2017),
  (8, 'Marder',   3, 'Junior', 40000, 2022),
  (9, 'Eule',     3, 'Mittel', 50500, 2021),
  (10,'Viper',    NULL, 'Mittel', 47000, 2022);

INSERT INTO missionen (id, name, abteilung_id, budget, status) VALUES
  (1, 'Operation Schattennetz', 1, 82000, 'aktiv'),
  (2, 'Projekt Glasauge',       1, 45000, 'abgeschlossen'),
  (3, 'Operation Eisvogel',     2, 120000,'aktiv'),
  (4, 'Projekt Sandsturm',      3, 60000, 'aktiv'),
  (5, 'Operation Stille Post',  3, 30000, 'pausiert');

INSERT INTO agenten_missionen (agent_id, mission_id, stunden) VALUES
  (1, 1, 120), (2, 1, 80), (3, 2, 60),
  (4, 3, 200), (6, 3, 150), (5, 3, 90),
  (7, 4, 110), (8, 4, 95), (9, 4, 70),
  (1, 3, 40), (7, 5, 30);
`;

// sql.js wird einmal global geladen und wiederverwendet
let _nzSqlJsPromise = null;
function nzLoadSqlJs() {
  if (_nzSqlJsPromise) return _nzSqlJsPromise;
  _nzSqlJsPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/sql-wasm.js';
    script.onload = () => {
      window.initSqlJs({
        locateFile: file => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/${file}`
      }).then(resolve).catch(reject);
    };
    script.onerror = () => reject(new Error('sql.js konnte nicht geladen werden.'));
    document.head.appendChild(script);
  });
  return _nzSqlJsPromise;
}

// Erzeugt eine frische, befüllte Datenbank-Instanz
async function nzFreshDb() {
  const SQL = await nzLoadSqlJs();
  const db = new SQL.Database();
  db.run(NZ_SCHEMA_SQL);
  db.run(NZ_SEED_SQL);
  return db;
}

// Führt SQL aus und gibt { columns, values, error } zurück (mehrere Statements möglich, letztes SELECT wird angezeigt)
function nzRunSql(db, sql) {
  try {
    const results = db.exec(sql);
    if (results.length === 0) return { columns: [], values: [], error: null, empty: true };
    const last = results[results.length - 1];
    return { columns: last.columns, values: last.values, error: null };
  } catch (e) {
    return { columns: [], values: [], error: e.message };
  }
}

function nzResultToHtml(result) {
  if (result.error) return `<div class="err">FEHLER: ${result.error}</div>`;
  if (result.empty) return `<div class="ok-msg">&gt; Befehl ausgeführt. (keine Ergebnistabelle, z. B. bei INSERT/UPDATE/DELETE)</div>`;
  if (result.values.length === 0) return `<div class="dim">&gt; Abfrage erfolgreich, aber 0 Zeilen zurückgegeben.</div>`;
  let html = '<div class="tbl-wrap"><table><thead><tr>' + result.columns.map(c => `<th>${c}</th>`).join('') + '</tr></thead><tbody>';
  result.values.forEach(row => {
    html += '<tr>' + row.map(v => `<td>${v === null ? 'NULL' : v}</td>`).join('') + '</tr>';
  });
  html += '</tbody></table></div>';
  return html;
}

/**
 * Baut einen einfachen Sandkasten (Textarea + Ausführen-Button) in ein Element.
 * containerId: Ziel-Div, initialSql: Startwert im Textfeld
 */
function nzBuildSandbox(containerId, initialSql, label) {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.innerHTML = `
    <div class="sandbox">
      <textarea id="${containerId}-input" spellcheck="false">${initialSql || ''}</textarea>
      <div class="sandbox-actions">
        <button class="btn primary" id="${containerId}-run">Ausführen</button>
        <button class="btn small" id="${containerId}-reset">DB zurücksetzen</button>
        <span class="sandbox-status" id="${containerId}-status">${label || 'bereit'}</span>
      </div>
      <div class="sandbox-out" id="${containerId}-out"></div>
    </div>`;

  let dbPromise = nzFreshDb();
  const statusEl = document.getElementById(`${containerId}-status`);
  const outEl = document.getElementById(`${containerId}-out`);

  document.getElementById(`${containerId}-run`).addEventListener('click', async () => {
    statusEl.textContent = 'führe aus…';
    try {
      const db = await dbPromise;
      const sql = document.getElementById(`${containerId}-input`).value;
      const result = nzRunSql(db, sql);
      outEl.innerHTML = nzResultToHtml(result);
      statusEl.textContent = result.error ? 'Fehler' : 'ok';
    } catch (e) {
      outEl.innerHTML = `<div class="err">Sandkasten konnte nicht geladen werden: ${e.message}</div>`;
      statusEl.textContent = 'Ladefehler';
    }
  });

  document.getElementById(`${containerId}-reset`).addEventListener('click', () => {
    dbPromise = nzFreshDb();
    outEl.innerHTML = '<div class="dim">&gt; Datenbank zurückgesetzt.</div>';
    statusEl.textContent = 'zurückgesetzt';
  });
}
