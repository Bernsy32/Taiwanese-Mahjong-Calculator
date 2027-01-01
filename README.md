# Tanwanese Mahjong Calculator

Calculates payouts for Tanwanese (16-tile) mahjong: base (底) + fan (番) × per-fan value; self-draw (自摸) is paid by all three opponents.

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

**📷 Upload Photo** (under "From a photo") reads the tiles on the phone itself: a small tile detector (YOLO11n, `public/models/tiles.onnx`, run with onnxruntime-web) finds every tile, and `src/vision/layout.ts` works out the rows, the 明 sets, the 暗 hand, the winning tile (the tile set apart from the rows) and the flowers. It uses the phone's graphics chip (WebGPU) where available, falling back to the processor. No API key or internet is needed after the first load (about 7 MB compressed, then cached). The first photo is slower because the reader loads and warms up; it starts loading when "From a photo" is opened, and later photos read almost instantly.

If the layout doesn't make a complete hand and an Anthropic API key is saved, the photo goes to Claude (`claude-opus-5-5`) instead; **Ask Claude** forces that. The key is optional, stays in that browser's localStorage, and each Claude read is one paid API call.

### Teach my flowers

Flower artwork differs a lot between tile sets, so each phone can learn its own:

1. Lay your 8 flower tiles face up in one row, in this order: 春 夏 秋 冬 (red numbers 1–4), then 梅 蘭 菊 竹 (blue numbers 1–4).
2. Leave a small gap around them and keep other tiles out of the picture.
3. Open "From a photo", tap **🌸 Teach my flowers** (the ? next to it shows these steps), and take the photo from above in good light.
4. Done. Later photos compare each flower with your 8 (any rotation) and pick the closest. Do it once per phone, and again if you change tile sets; **Forget** removes them.

The references are 24×24 pictures in localStorage (`src/vision/flowers.ts`).

### Training the detector

Scripts are in `ml/` (Python 3.12, `pip install ultralytics`): `prepare.py` merges the datasets in `ml/datasets/` into the calculator's tile codes, `train.py` trains, then `yolo export model=runs/tiles/weights/best.pt format=onnx` and copy the result to `public/models/tiles.onnx`.

Training data (CC BY 4.0, Roboflow Universe): [Mahjong-Tiles-Merged](https://universe.roboflow.com/test-ag8z6/mahjong-tiles-merged) and [mahjong_data](https://universe.roboflow.com/mahjong-asqzm/mahjong_data).
