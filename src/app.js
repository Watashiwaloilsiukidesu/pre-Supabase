/* ============================================================
   NHL Mini Database — Supabase connection & form handling
   ------------------------------------------------------------
   Setup:
   1. Create a free project at https://supabase.com
   2. Open the SQL Editor and run schema.sql once
   3. Go to Project Settings -> API Keys
        Project URL      -> SUPABASE_URL below
        Publishable key  -> SUPABASE_KEY below
        (older projects call this the "anon" key — same idea)
   4. Open index.html in a browser (or serve this folder locally)
   ============================================================ */

const SUPABASE_URL = "https://oiuuumvjteyfyhguhgfu.supabase.co";
const SUPABASE_KEY = "sb_publishable_eoPOJfqbDxNq3aMfPAGn3w_tnO1jD_z";

const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

/* ---------------- Tabs ---------------- */
document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(b => {
      b.classList.remove("active");
      b.setAttribute("aria-selected", "false");
    });
    document.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
    btn.classList.add("active");
    btn.setAttribute("aria-selected", "true");
    document.getElementById(btn.dataset.tab).classList.add("active");
  });
});

/* ---------------- Small helpers ---------------- */
function setStatus(id, message, ok) {
  const el = document.getElementById(id);
  el.textContent = message;
  el.className = "status " + (ok ? "ok" : "error");
}

function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

// Rebuilds a <select>'s options from a list of records. Always resets
// to the placeholder — simplest predictable behavior after every reload.
function fillSelect(selectEl, items, valueKey, labelKey, placeholder) {
  selectEl.innerHTML =
    `<option value="" disabled selected>${escapeHtml(placeholder)}</option>` +
    items.map(i => `<option value="${escapeHtml(i[valueKey])}">${escapeHtml(i[labelKey])}</option>`).join("");
}

// Fills a <tbody>, or shows a friendly empty state if there are no rows.
function fillTable(tbodySelector, rows, rowHtmlFn, emptyColspan, emptyText) {
  const tbody = document.querySelector(tbodySelector);
  tbody.innerHTML = rows.length
    ? rows.map(rowHtmlFn).join("")
    : `<tr class="empty-row"><td colspan="${emptyColspan}">${escapeHtml(emptyText)}</td></tr>`;
}

/* ================= TEAM ================= */
async function loadTeams() {
  const { data, error } = await db.from("team").select("*").order("team_name");
  if (error) {
    console.error(error);
    setStatus("team-status", "Could not load teams: " + error.message, false);
    return;
  }

  fillTable("#team-table tbody", data, t =>
    `<tr><td>${escapeHtml(t.team_name)}</td><td>${escapeHtml(t.city_name)}</td><td>${escapeHtml(t.coach)}</td><td>${escapeHtml(t.captain_id) || "—"}</td></tr>`,
    4, "No teams yet."
  );

  fillSelect(document.getElementById("player-team-select"), data, "team_name", "team_name", "Select team");
  fillSelect(document.getElementById("captain-team-select"), data, "team_name", "team_name", "Select team");
  fillSelect(document.getElementById("host-team-select"), data, "team_name", "team_name", "Select host team");
  fillSelect(document.getElementById("guest-team-select"), data, "team_name", "team_name", "Select guest team");

  updateCaptainPlayerOptions();
}

document.getElementById("team-form").addEventListener("submit", async e => {
  e.preventDefault();
  const team_name = document.getElementById("team-name").value.trim();
  const city_name = document.getElementById("city-name").value.trim();
  const coach = document.getElementById("coach").value.trim() || null;

  const { error } = await db.from("team").insert([{ team_name, city_name, coach }]);
  if (error) { setStatus("team-status", "Error: " + error.message, false); return; }

  setStatus("team-status", `Team "${team_name}" added.`, true);
  e.target.reset();
  loadTeams();
});

/* -------- Set captain -------- */
let allPlayers = []; // cached from loadPlayers(), used to filter captain candidates

function updateCaptainPlayerOptions() {
  const teamSelect = document.getElementById("captain-team-select");
  const selected = teamSelect.value;
  const filtered = selected ? allPlayers.filter(p => p.team_name === selected) : [];
  fillSelect(
    document.getElementById("captain-player-select"),
    filtered, "player_id", "player_name",
    selected ? (filtered.length ? "Select captain" : "No players on this team yet") : "Pick a team first"
  );
}
document.getElementById("captain-team-select").addEventListener("change", updateCaptainPlayerOptions);

document.getElementById("captain-form").addEventListener("submit", async e => {
  e.preventDefault();
  const team_name = document.getElementById("captain-team-select").value;
  const captain_id = document.getElementById("captain-player-select").value;

  const { error } = await db.from("team").update({ captain_id }).eq("team_name", team_name);
  if (error) { setStatus("captain-status", "Error: " + error.message, false); return; }

  setStatus("captain-status", `${captain_id} is now captain of ${team_name}.`, true);
  loadTeams();
});

/* ================= PLAYER ================= */
async function loadPlayers() {
  const { data, error } = await db.from("player").select("*").order("player_id");
  if (error) {
    console.error(error);
    setStatus("player-status", "Could not load players: " + error.message, false);
    return;
  }
  allPlayers = data;

  fillTable("#player-table tbody", data, p =>
    `<tr><td>${escapeHtml(p.player_id)}</td><td>${escapeHtml(p.player_name)}</td><td>${escapeHtml(p.player_position)}</td><td>${escapeHtml(p.skill_level)}</td><td>${escapeHtml(p.team_name)}</td></tr>`,
    5, "No players yet."
  );

  fillSelect(document.getElementById("injury-player-select"), data, "player_id", "player_name", "Select player");
  updateCaptainPlayerOptions();
}

document.getElementById("player-form").addEventListener("submit", async e => {
  e.preventDefault();
  const player_id = document.getElementById("player-id").value.trim();
  const player_name = document.getElementById("player-name").value.trim();
  const player_position = document.getElementById("player-position").value.trim() || null;
  const skill_level = document.getElementById("skill-level").value.trim() || null;
  const team_name = document.getElementById("player-team-select").value;

  const { error } = await db.from("player").insert([{ player_id, player_name, player_position, skill_level, team_name }]);
  if (error) { setStatus("player-status", "Error: " + error.message, false); return; }

  setStatus("player-status", `Player "${player_name}" added.`, true);
  e.target.reset();
  loadPlayers();
});

/* ================= INJURY RECORD ================= */
async function loadInjuries() {
  const { data, error } = await db.from("injury_record").select("*, player(player_name)").order("injury_id");
  if (error) {
    console.error(error);
    setStatus("injury-status", "Could not load injury records: " + error.message, false);
    return;
  }

  fillTable("#injury-table tbody", data, i =>
    `<tr><td>${escapeHtml(i.injury_id)}</td><td>${escapeHtml(i.player?.player_name ?? i.player_id)}</td><td>${escapeHtml(i.description)}</td></tr>`,
    3, "No injury records yet."
  );
}

document.getElementById("injury-form").addEventListener("submit", async e => {
  e.preventDefault();
  const injury_id = document.getElementById("injury-id").value.trim();
  const player_id = document.getElementById("injury-player-select").value;
  const description = document.getElementById("injury-description").value.trim() || null;

  const { error } = await db.from("injury_record").insert([{ injury_id, player_id, description }]);
  if (error) { setStatus("injury-status", "Error: " + error.message, false); return; }

  setStatus("injury-status", "Injury record added.", true);
  e.target.reset();
  loadInjuries();
});

/* ================= GAME ================= */
async function loadGames() {
  const { data, error } = await db.from("game").select("*").order("game_date", { ascending: false });
  if (error) {
    console.error(error);
    setStatus("game-status", "Could not load games: " + error.message, false);
    return;
  }

  fillTable("#game-table tbody", data, g =>
    `<tr><td>${escapeHtml(g.game_id)}</td><td>${escapeHtml(g.host_team)}</td><td>${escapeHtml(g.guest_team)}</td><td>${escapeHtml(g.game_date)}</td><td>${escapeHtml(g.score)}</td></tr>`,
    5, "No games yet."
  );
}

document.getElementById("game-form").addEventListener("submit", async e => {
  e.preventDefault();
  const game_id = document.getElementById("game-id").value.trim();
  const host_team = document.getElementById("host-team-select").value;
  const guest_team = document.getElementById("guest-team-select").value;
  const game_date = document.getElementById("game-date").value || null;
  const score = document.getElementById("game-score").value.trim() || null;

  if (host_team === guest_team) {
    setStatus("game-status", "Host and guest team must be different.", false);
    return;
  }

  const { error } = await db.from("game").insert([{ game_id, host_team, guest_team, game_date, score }]);
  if (error) { setStatus("game-status", "Error: " + error.message, false); return; }

  setStatus("game-status", "Game added.", true);
  e.target.reset();
  loadGames();
});

/* ================= Init ================= */
(async function init() {
  await loadTeams();
  await loadPlayers();
  await loadInjuries();
  await loadGames();
})();
