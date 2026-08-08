# NHL Mini Database — Supabase + PostgreSQL

A small full-stack project: a PostgreSQL schema (via Supabase) plus a raw HTML/CSS/JS
front end for entering and browsing Team, Player, Injury Record and Game data, built
from the ER diagram / Mermaid code / NHL requirements text.

## Files

| File | Purpose |
|---|---|
| `schema.sql` | Run once in the Supabase SQL Editor. Creates all 4 tables, RLS policies, and Data API grants. |
| `index.html` | Page structure — one tab per table, each with a form and a live table. |
| `style.css` | Styling only, no logic. |
| `app.js` | Every Supabase call: connect, insert, select, update. **You edit the top of this file.** |

## Setup (5 minutes)

1. **Create a project** at [supabase.com](https://supabase.com) — the free tier is enough.
2. **Run the schema.** Your project → SQL Editor → New query → paste in the entire
   contents of `schema.sql` → Run.
3. **Grab your API keys.** Project Settings → API Keys.
   - Copy the **Project URL**.
   - Copy the **Publishable key** (newer projects show this directly; older projects
     show the equivalent as the **anon** key under a "Legacy API Keys" tab — either
     works fine here).
4. **Paste both into `app.js`**, replacing `SUPABASE_URL` and `SUPABASE_KEY`.
5. **Open `index.html`** in a browser. No build step, no server required.
   If your browser blocks the request from a local `file://` page, serve the folder
   instead, e.g. `python3 -m http.server` from inside it, then visit `http://localhost:8000`.

## Schema — ER diagram term → table.column

| ER diagram entity | Table | Attributes |
|---|---|---|
| ทีม (Team) | `team` | `team_name` (PK), `city_name`, `coach`, `captain_id` |
| ผู้เล่น (Player) | `player` | `player_id` (PK), `player_name`, `player_position`, `skill_level`, `team_name` (FK → team) |
| ประวัติการบาดเจ็บ (Injury Record) | `injury_record` | `injury_id` (PK), `player_id` (FK → player), `description` |
| เกม (Game) | `game` | `game_id` (PK), `host_team` (FK → team), `guest_team` (FK → team), `game_date`, `score` |

This lines up with both the Mermaid diagram and the original NHL requirements text:
a team owns many players, one of a team's own players can be its captain, a game is
always between two teams, and a player can accumulate many injury records.

## Two design decisions worth understanding

**Why "Set team captain" is its own form, separate from "Add team."**
`team.captain_id` points at `player.player_id`, and `player.team_name` points back at
`team.team_name`. Postgres can't create either table first, since each one references
a table that doesn't exist yet — a genuine chicken-and-egg problem. `schema.sql` breaks
the cycle by creating `team` with `captain_id` as a plain nullable column (no constraint
yet), creating `player` next (its FK to `team` works immediately, since `team` already
exists), and only then running `ALTER TABLE team ADD CONSTRAINT ... FOREIGN KEY
(captain_id) REFERENCES player(...)` to close the loop. Practically, that means the
workflow is always: add a team → add its players → come back and assign one of them as
captain. The UI's captain dropdown is filtered to players already on the selected team.

**Why `schema.sql` ends with `GRANT` statements.**
Since May 2026, new Supabase projects stopped auto-exposing new tables to the Data API
(the REST layer `supabase-js` actually talks to) — access now has to be granted
explicitly, as a layer separate from Row Level Security. RLS decides which *rows* a
request is allowed to see; grants decide whether the API can reach the *table* at all.
`schema.sql` grants `anon` (and `authenticated`) exactly the privileges each table
needs — `team` also gets `UPDATE`, since setting a captain is an update, not an insert.
Skip that block and every call from `app.js` fails with a permissions error even though
the RLS policies above it are completely correct — worth knowing so it doesn't look like
a mystery bug if you ever write a Supabase table by hand without it.

## Security note

The RLS policies here let anyone holding the publishable key read and write every
table — appropriate for a public demo or class project with no login system, not for
anything holding real user data. Adding Supabase Auth and scoping policies to a
specific user is the natural next step if this grows beyond a mini project.
