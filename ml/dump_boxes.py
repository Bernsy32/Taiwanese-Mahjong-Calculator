"""Dump detections on ml/real/*.jpg as JSON test fixtures for src/vision/layout.test.ts."""
import json
from pathlib import Path
from ultralytics import YOLO
HERE = Path(__file__).parent
m = YOLO(HERE / 'runs/tiles/weights/best.pt')
out = {}
for r in m.predict(HERE / 'real', imgsz=640, conf=0.25, agnostic_nms=True, device='cpu', verbose=False):
    h, w = r.orig_shape
    out[Path(r.path).stem] = {'width': w, 'height': h, 'boxes': [
        {'cls': int(b.cls), 'conf': round(float(b.conf), 3), **dict(zip('xywh', [round(float(v), 1) for v in b.xywh[0]]))} for b in r.boxes]}
p = HERE.parent / 'src/vision/fixtures/realBoxes.json'
p.parent.mkdir(exist_ok=True)
p.write_text(json.dumps(out, indent=0))
print({k: len(v['boxes']) for k, v in out.items()})
