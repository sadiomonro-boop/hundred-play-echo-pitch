# Selection note — author pairwise judgment (not a model verdict)

Live-model blind test could NOT run tonight: Pollinations anonymous tier hit
its shared 100-replies/day IP cap (resets 00:00 UTC 8 Dec). See blind_results.json.
The rubric proxy (rubric.mjs, pre-registered rules) scored all three real
candidates 10/10 on C1–C5 and the generic baseline 6/10 (loses every pair,
C3=0) — the rubric sanity-check passes. The rubric's winner was cloud-shepherd
only via the byte tie-break (415 vs 458 vs 459 bytes).

Qualitative author judgment, house criteria in order (C2 first):
- C2 replayability: effectively tied. All three name multiple changers AND a
  concrete pull-back: Echo (new seed cave + echo pitch per depth; unmapped
  black spots on the atlas), Driftwood (river bends + docks move + letters
  change; undelivered mail stacks into a backlog), Cloud (wind + cloud
  shapes + field layouts reshuffle; wilted crops stay wilted).
- C3 originality: first real difference. Echo's twist — mapping a cave you
  can never see by shouting to paint its walls in sound — is the most
  distinct concrete twist of the three; Driftwood (self-redrawing river +
  mail) and Cloud (herding rain clouds) are fresh but closer to familiar
  ideas (delivery runs, weather control).
- C4 clarity: Echo's first 30 seconds are the most cinematic (shout, watch
  the echo sketch the walls in light, sprint toward the glow before it dies).
- C5 buildability: all three are one small loop; tied.
- Bytes: only breaks exact win-rate ties in the final ranking, not pairwise
  verdicts — so the rubric's byte tie-break must not override a real C3 gap.

Decision: ECHO-CARTOGRAPHER wins (C2 tie → C3 lead → C4 lead).
Driftwood second, Cloud third, baseline last.

Follow-up for the coordinator: re-run work/blind_test.mjs after the
Pollinations reset (00:00 UTC 8 Dec, 07:00 WIB) and, if the model judge
disagrees with this pick, iterate with a resubmission (quota 5/day).
