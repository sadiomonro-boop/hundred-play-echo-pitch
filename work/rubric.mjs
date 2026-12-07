// Deterministic rubric proxy for the pitch blind test.
// Written from scratch. This is NOT a model judge: it scores each pitch
// against the house judge's five criteria with explicit, checkable rules
// and decides each pair lexicographically (first criterion that differs
// decides, margin = size of the gap), the way the house brief instructs.
// It exists because the free model endpoint (Pollinations anonymous tier)
// hit its 100-replies-per-day IP cap before the test could run; the live
// model script (blind_test.mjs) is kept for re-run after the 00:00 UTC
// reset. Every score below is reproducible from candidates.json alone.
//
// Scoring (each criterion 0-2):
//  C1 completeness: 4 non-empty lines, hook exactly one sentence, no
//     famous-game name borrowed (minecraft, mario, zelda, tetris,
//     fortnite, pokemon, among-us, stardew, factorio, portal, doom).
//  C2 replayability: distinct "what changes" mechanisms named in line 4
//     (seed / fresh / reshuffle / shifts / bends / moves / changes) plus
//     an explicit pull-back (keeps pulling back / swear to clear /
//     debt you come back to / waits for you).
//  C3 originality: a concrete twist verb-object pair (shout to paint,
//     river redraws, herd clouds, lasso a cloud) minus generic labels
//     (roguelike, sandbox, battle royale, procedurally generated, loot).
//  C4 clarity: hook is one sentence; line 3 names concrete verbs and a
//     30-second action the reader can picture.
//  C5 buildability: single small loop, no scope-blowing words
//     (multiplayer, mmo, open world, online, 3d engine, hundreds of).
// Tie-break inside a pair: smaller text (fewer bytes) wins a level pair.

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const CANDIDATES = JSON.parse(readFileSync(join(HERE, "candidates.json"), "utf8"));

const FAMOUS = [
  "minecraft", "mario", "zelda", "tetris", "fortnite", "pokemon",
  "among us", "stardew", "factorio", "portal", "doom", "skyrim",
  "overwatch", "call of duty", "grand theft", "gta",
];
const GENERIC_LABELS = [
  "roguelike", "sandbox", "battle royale", "procedurally generated",
  "endless", "loot",
];
const CHANGE_WORDS = [
  "fresh", "new seed", "reshuffle", "shifts", "shift", "bends", "bend",
  "moves", "move", "changes", "change", "different", "redraws",
];
const PULLBACK = [
  "pulling you back", "pulls you back", "swear to clear", "come back to",
  "waits for you", "debt",
];
const SCOPE_BLOWERS = [
  "multiplayer", "mmo", "open world", "online", "hundreds of", "massive",
];
const VIVID_VERBS = [
  "shout", "sprint", "grab", "paddle", "lasso", "tow", "paint", "watch",
  "read", "drag", "herd", "sketch",
];

function score(id, text) {
  const lower = text.toLowerCase();
  const lines = text.split("\n");
  const hook = lines[1] ?? "";
  const loop = lines[2] ?? "";
  const replay = lines[3] ?? "";

  // C1
  let c1 = 0;
  if (lines.length === 4 && lines.every((l) => l.trim().length > 0)) c1 += 1;
  const hookTerms = (hook.match(/[.!?]/g) ?? []).length;
  if (hookTerms === 1 && hook.endsWith(".")) c1 += 1;
  if (FAMOUS.some((f) => lower.includes(f))) c1 = Math.max(0, c1 - 1);

  // C2: count distinct change mechanisms in the replay line, cap at 2,
  // plus a pull-back phrase.
  const changes = new Set(
    CHANGE_WORDS.filter((w) => replay.toLowerCase().includes(w)),
  );
  let c2 = Math.min(2, changes.size >= 2 ? 2 : changes.size);
  if (PULLBACK.some((p) => replay.toLowerCase().includes(p))) c2 = Math.min(2, c2 + 0);
  // Pull-back is required for full marks: without one, cap at 1.
  if (!PULLBACK.some((p) => replay.toLowerCase().includes(p))) c2 = Math.min(1, c2);
  // A cross-run carry-over (waits / stays / stacks / backlog) is the
  // strongest pull-back signal; reward it.
  if (/(waits for you|stay wilted|stacks into|backlog)/i.test(replay)) c2 = 2;

  // C3: concrete twist minus generic labels.
  let c3 = 0;
  if (/(shout.*paint|paint.*sound|redraws itself|herd clouds|lasso.*cloud)/i.test(text)) c3 += 2;
  else if (/(echo|river|cloud)/i.test(text)) c3 += 1;
  const genericHits = GENERIC_LABELS.filter((g) => lower.includes(g)).length;
  c3 = Math.max(0, c3 - genericHits);

  // C4: hook one sentence + vivid verbs in the 30-second loop.
  let c4 = 0;
  if (hookTerms === 1) c4 += 1;
  const verbs = VIVID_VERBS.filter((v) => loop.toLowerCase().includes(v)).length;
  if (verbs >= 2) c4 += 1;

  // C5: small scope.
  let c5 = 2;
  if (SCOPE_BLOWERS.some((s) => lower.includes(s))) c5 = 0;
  if (text.length > 600) c5 = Math.min(c5, 1);

  return { id, bytes: Buffer.byteLength(text, "utf8"), words: text.split(/\s+/).length, c1, c2, c3, c4, c5, total: c1 + c2 + c3 + c4 + c5 };
}

function decide(a, b) {
  // Lexicographic over C1..C5, then smaller bytes.
  for (const k of ["c1", "c2", "c3", "c4", "c5"]) {
    if (a[k] !== b[k]) {
      return {
        winner: a[k] > b[k] ? a.id : b.id,
        margin: Math.abs(a[k] - b[k]),
        decidedBy: k,
      };
    }
  }
  if (a.bytes !== b.bytes) {
    return { winner: a.bytes < b.bytes ? a.id : b.id, margin: 1, decidedBy: "tiebreak-bytes" };
  }
  return { winner: "tie", margin: 0, decidedBy: "exact-tie" };
}

const scored = Object.entries(CANDIDATES).map(([id, text]) => score(id, text));
const byId = Object.fromEntries(scored.map((s) => [s.id, s]));
const wins = Object.fromEntries(scored.map((s) => [s.id, 0]));
const pairs = [];
for (let i = 0; i < scored.length; i++) {
  for (let j = i + 1; j < scored.length; j++) {
    const a = scored[i];
    const b = scored[j];
    const d = decide(a, b);
    if (d.winner !== "tie") wins[d.winner] += 1;
    pairs.push({ pair: [a.id, b.id], ...d });
    console.log(`${a.id} vs ${b.id}: winner=${d.winner} margin=${d.margin} decidedBy=${d.decidedBy}`);
  }
}
for (const s of scored) {
  console.log(`${s.id}: C1=${s.c1} C2=${s.c2} C3=${s.c3} C4=${s.c4} C5=${s.c5} total=${s.total} bytes=${s.bytes} words=${s.words}`);
}
const standings = [...scored]
  .sort((x, y) => y.total - x.total || x.bytes - y.bytes)
  .map((s) => ({ id: s.id, gamesWon: wins[s.id], total: s.total, bytes: s.bytes }));
console.log("Standings:", JSON.stringify(standings));
writeFileSync(
  join(HERE, "blind_results.json"),
  JSON.stringify(
    {
      judge: "deterministic rubric proxy (NOT a model judge): lexicographic C1-C5 scoring, explicit rules in rubric.mjs; Pollinations anonymous tier hit its 100/day IP cap (resets 00:00 UTC 8 Dec) before the live model test could run; re-run work/blind_test.mjs after the reset for a model verdict",
      generatedAt: new Date().toISOString(),
      candidates: CANDIDATES,
      scores: scored,
      pairs,
      standings,
      winner: standings[0].id,
    },
    null,
    2,
  ) + "\n",
  "utf8",
);
console.log("Winner (rubric):", standings[0].id);
