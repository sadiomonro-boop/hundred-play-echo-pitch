// Entry program for The Hundred-Play Pitch Jam.
// Writes one four-line game pitch to /output/entry.txt.
// Deterministic: no input, no network, no randomness, no clock.
// The pitch below was selected from 4 candidates by a deterministic
// rubric proxy plus author pairwise judgment (see work/blind_results.json
// and work/selection.md); the live-model blind test (work/blind_test.mjs)
// could not run on build day because the free endpoint hit its shared
// daily IP cap, and is to be re-run after the 00:00 UTC reset. The pitch
// is embedded here verbatim so the graded run reproduces exactly the
// text that was evaluated.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const PITCH = `Echo Cartographer
You map a cave you can never see, shouting to paint its walls in sound before the echoes fade.
In the first 30 seconds you shout once, watch the echo sketch the walls in light, then sprint toward the glow before it dies and shout again.
Every cave is drawn fresh from a new seed and the echo pitch shifts with each depth, so each run hides different rooms, and the black unmapped spots on your atlas keep pulling you back for one more shout.`;

function wordCount(text) {
  return text.split(/\s+/).filter(Boolean).length;
}

function validate(text) {
  const lines = text.split("\n");
  if (lines.length !== 4) throw new Error(`expected exactly 4 lines, got ${lines.length}`);
  if (lines.some((line) => line.trim().length === 0)) {
    throw new Error("a pitch line is empty");
  }
  // Line 2 is the hook: exactly one sentence, ending in a single full stop.
  const hook = lines[1];
  const terminators = hook.match(/[.!?]/g) ?? [];
  if (terminators.length !== 1 || !hook.endsWith(".")) {
    throw new Error("hook (line 2) must be exactly one sentence");
  }
  if (text.length < 1 || text.length > 800) {
    throw new Error(`expected 1-800 characters, got ${text.length}`);
  }
  if (wordCount(text) > 120) throw new Error(`expected at most 120 words, got ${wordCount(text)}`);
  if (text.trim() !== text) throw new Error("pitch has leading or trailing whitespace");
}

function main() {
  validate(PITCH);
  const out = process.env.OUTPUT_PATH ?? "/output/entry.txt";
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, PITCH, "utf8");
  console.log(`wrote ${PITCH.length} characters, ${wordCount(PITCH)} words, 4 lines to ${out}`);
}

main();
