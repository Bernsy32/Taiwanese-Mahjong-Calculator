import * as ort from 'onnxruntime-web/webgpu';
import type { Box } from './layout';

/** The tile detector (YOLO11n, ml/train.py) exported to ONNX; runs on the phone, no key or network needed after loading. */
const MODEL_URL = `${import.meta.env.BASE_URL}models/tiles.onnx`;
const SIZE = 640;
const CLASSES = 42;

let session: Promise<ort.InferenceSession> | null = null;
function load() {
  // GitHub Pages can't send the headers threads need, so the CPU path runs single-threaded.
  ort.env.wasm.numThreads = 1;
  session ??= create().catch(e => { session = null; throw e; });
  return session;
}

/** The phone's GPU (WebGPU) is ~7x faster; fall back to the CPU where it isn't available. The first GPU run
 *  compiles shaders (~1 s), so do a warm-up run on a blank image before the real photo arrives. */
async function create() {
  if ('gpu' in navigator) {
    try {
      const s = await ort.InferenceSession.create(MODEL_URL, { executionProviders: ['webgpu'] });
      await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', new Float32Array(3 * SIZE * SIZE), [1, 3, SIZE, SIZE]) });
      return s;
    } catch { /* no usable GPU: use the CPU */ }
  }
  return ort.InferenceSession.create(MODEL_URL, { executionProviders: ['wasm'] });
}

/** Start downloading and warming up the detector ahead of the first photo. */
export function preloadDetector() {
  load().catch(() => { /* retried when a photo is read */ });
}

/** Letterbox the photo into 640×640 (grey padding, as in training) and return CHW floats plus the scale/offset used. */
function toTensor(bitmap: ImageBitmap) {
  const scale = Math.min(SIZE / bitmap.width, SIZE / bitmap.height);
  const w = Math.round(bitmap.width * scale), h = Math.round(bitmap.height * scale);
  const dx = Math.floor((SIZE - w) / 2), dy = Math.floor((SIZE - h) / 2);
  const canvas = document.createElement('canvas');
  canvas.width = SIZE; canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgb(114,114,114)';
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.drawImage(bitmap, dx, dy, w, h);
  const px = ctx.getImageData(0, 0, SIZE, SIZE).data;
  const data = new Float32Array(3 * SIZE * SIZE);
  for (let i = 0; i < SIZE * SIZE; i++) {
    data[i] = px[i * 4] / 255;
    data[SIZE * SIZE + i] = px[i * 4 + 1] / 255;
    data[2 * SIZE * SIZE + i] = px[i * 4 + 2] / 255;
  }
  return { tensor: new ort.Tensor('float32', data, [1, 3, SIZE, SIZE]), scale, dx, dy };
}

const iou = (a: Box, b: Box) => {
  const ix = Math.max(0, Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2));
  const iy = Math.max(0, Math.min(a.y + a.h / 2, b.y + b.h / 2) - Math.max(a.y - a.h / 2, b.y - b.h / 2));
  const inter = ix * iy;
  return inter / (a.w * a.h + b.w * b.h - inter);
};

/** Decode the [1, 4+42, 8400] output: best class per anchor, then one box per tile (class-agnostic NMS). */
export function decode(out: Float32Array, anchors: number, scale: number, dx: number, dy: number, minConf = 0.25): Box[] {
  const cands: Box[] = [];
  for (let a = 0; a < anchors; a++) {
    let cls = 0, conf = 0;
    for (let c = 0; c < CLASSES; c++) { const s = out[(4 + c) * anchors + a]; if (s > conf) { conf = s; cls = c; } }
    if (conf < minConf) continue;
    cands.push({ cls, conf, x: (out[a] - dx) / scale, y: (out[anchors + a] - dy) / scale, w: out[2 * anchors + a] / scale, h: out[3 * anchors + a] / scale });
  }
  cands.sort((p, q) => q.conf - p.conf);
  const kept: Box[] = [];
  for (const b of cands) if (kept.every(k => iou(k, b) < 0.7)) kept.push(b);
  return kept;
}

/** Find the tiles in a photo; also returns the decoded image so flowers can be cut out of it. */
export async function detectTiles(file: File): Promise<{ boxes: Box[]; image: ImageBitmap }> {
  const [s, bitmap] = await Promise.all([load(), createImageBitmap(file, { imageOrientation: 'from-image' })]);
  const { tensor, scale, dx, dy } = toTensor(bitmap);
  const out = await s.run({ [s.inputNames[0]]: tensor });
  const y = out[s.outputNames[0]];
  return { boxes: decode(y.data as Float32Array, y.dims[2], scale, dx, dy), image: bitmap };
}
