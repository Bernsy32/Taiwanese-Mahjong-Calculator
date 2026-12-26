# Fanwanese Mahjong Calculator

Calculates payouts for Fanwanese (16-tile) mahjong: base (底) + fan (番) × per-fan value; self-draw (自摸) is paid by all three opponents.

## Develop

```
npm install
npm run dev     # local server
npm test        # unit tests (Vitest)
npm run build   # type-check + production build
npm run lint
```

Scoring logic lives in `src/scoring/` (`score.ts` is the fan engine). Rule decisions: `docs/scoring-rules.md`.

## Photo recognition

"From a photo" sends the picture to Claude (`claude-opus-5-5`, vision + structured JSON output) and loads the tiles it finds into the editor for checking. It needs an Anthropic API key (Claude Console → API keys), entered in the page and stored only in that browser's localStorage; calls go straight from the browser to the API (`dangerouslyAllowBrowser`). Each photo is one paid API call. Code: `src/vision/`.
