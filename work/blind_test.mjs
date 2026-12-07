// Blind pairwise judge for pitch candidates.
// Written from scratch for this bounty. Uses the free Pollinations text
// endpoint (no key, no spend). Mirrors the house judge: same criterion
// order, no ties, margin 1-5, each pair judged in both orders, game score
// is the mean of the two calls (winner gets 0.5 + margin/10 per call).
// Usage: node work/blind_test.mjs  (reads candidates from candidates.json
// in this same directory, writes blind_results.json next to it)

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const CANDIDATES = JSON.parse(readFileSync(join(HERE, "candidates.json"), "utf8"));

const JUDGE_SYSTEM = [
  "You are a game designer who has spent a decade pitching, greenlighting",
  "and shipping small games people keep coming back to.",
  "You are shown two pitches, Entry A and Entry B. Pick the pitch that",
  "makes the best case for a game you would happily play a hundred times.",
  "Weigh them on these, most important first:",
  "1. The pitch is one original game, with a name, a hook, a core loop and",
  "a replay reason all present; one that misses a line, pitches a game",
  "that already exists, or pitches something that is not a game loses to",
  "any original game pitch.",
  "2. Replayability: it names what changes between runs and what",
  "specifically draws a player back, so a hundred plays sounds plausible",
  "rather than promised.",
  "3. Originality: the idea stands on its own rather than borrowing a",
  "famous game's name, setting or rules, and its twist is concrete instead",
  "of a generic label like roguelike, sandbox or battle royale.",
  "4. Clarity: the hook is one clear sentence and the first thirty seconds",
  "are vivid enough that a reader could explain the game to a friend.",
  "5. Buildability: the loop, rules and scope are small enough that a",
  "small team could get a first playable version working.",
  "A pitch that lists features without showing the moment to moment fun",
  "reads weaker than one a player could picture immediately.",
  "Go through the criteria in order, find the first one where they differ,",
  "and let that decide unless a later one differs by much more.",
  "Answer with a short reason, then on its own line: Verdict: A or Verdict: B,",
  "then on its own line: Margin: 1 to 5 (1 by a hair, 5 overwhelmingly better).",
  "You must pick one. There is no tie.",
].join("\n");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function judgeOnce(first, second) {
  // GET form: the anonymous tier serves GET prompts; POST returned 402 and
  // the classic endpoint 503s under load, so retry with backoff.
  const prompt =
    JUDGE_SYSTEM +
    "\n\nEntry A:\n" +
    first.text +
    "\n\nEntry B:\n" +
    second.text +
    "\n\nWhich pitch makes the best case for a game you would happily play a hundred times?";
  const url =
    "https://text.pollinations.ai/" + encodeURIComponent(prompt) + "?model=openai-fast";
  let lastError = null;
  for (let attempt = 1; attempt <= 8; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(120000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      const verdict = /verdict:\s*([AB])/i.exec(text);
      const margin = /margin:\s*([1-5])/i.exec(text);
      if (!verdict) throw new Error(`no verdict in reply: ${text.slice(0, 200)}`);
      return {
        winner: verdict[1].toUpperCase() === "A" ? first.id : second.id,
        margin: margin ? Number(margin[1]) : 1,
        reason: text.split("\n").filter(Boolean)[0]?.slice(0, 240) ?? "",
        raw: text,
      };
    } catch (err) {
      lastError = err;
      await sleep(10000 * attempt);
    }
  }
  throw lastError;
}

function gameScore(margin, won) {
  // House scoring: winner of a call gets 0.5 + margin/10, loser the rest.
  return won ? 0.5 + margin / 10 : 0.5 - margin / 10;
}

async function main() {
  const ids = Object.keys(CANDIDATES);
  const wins = Object.fromEntries(ids.map((id) => [id, 0]));
  const games = [];
  const pairResults = [];
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const a = { id: ids[i], text: CANDIDATES[ids[i]] };
      const b = { id: ids[j], text: CANDIDATES[ids[j]] };
      const callAB = await judgeOnce(a, b);
      await sleep(1500);
      const callBA = await judgeOnce(b, a);
      await sleep(1500);
      const scoreA =
        (gameScore(callAB.margin, callAB.winner === a.id) +
          gameScore(callBA.margin, callBA.winner === a.id)) /
        2;
      const scoreB = 1 - scoreA;
      const gameWinner = scoreA > 0.5 ? a.id : scoreB > 0.5 ? b.id : "tie";
      if (gameWinner !== "tie") wins[gameWinner] += 1;
      games.push({ pair: [a.id, b.id], scoreA, scoreB, winner: gameWinner });
      pairResults.push({
        pair: [a.id, b.id],
        orderAB: { winner: callAB.winner, margin: callAB.margin, reason: callAB.reason },
        orderBA: { winner: callBA.winner, margin: callBA.margin, reason: callBA.reason },
        gameScoreA: scoreA,
        gameScoreB: scoreB,
        gameWinner,
      });
      console.log(
        `${a.id} vs ${b.id}: AB->${callAB.winner} (m${callAB.margin}), ` +
          `BA->${callBA.winner} (m${callBA.margin}), game ${gameWinner} ` +
          `(A ${scoreA.toFixed(2)} / B ${scoreB.toFixed(2)})`,
      );
    }
  }
  const standings = ids
    .map((id) => ({ id, gamesWon: wins[id], gamesPlayed: ids.length - 1 }))
    .sort((x, y) => y.gamesWon - x.gamesWon);
  console.log("Standings:", JSON.stringify(standings));
  const out = {
    judge: "pollinations free text endpoint (anonymous tier, GET, model=openai-fast), house criteria order, both orders, margin 1-5",
    generatedAt: new Date().toISOString(),
    candidates: CANDIDATES,
    pairs: pairResults,
    standings,
    winner: standings[0].id,
  };
  writeFileSync(join(HERE, "blind_results.json"), JSON.stringify(out, null, 2) + "\n", "utf8");
  console.log("Winner:", standings[0].id);
}

main().catch((err) => {
  console.error("blind test failed:", err.message);
  process.exit(1);
});
