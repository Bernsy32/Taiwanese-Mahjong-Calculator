"""Run the detector on ml/real/*.jpg; write YOLO labels + annotated images to ml/runs/real."""
from pathlib import Path
from ultralytics import YOLO
HERE = Path(__file__).parent
m = YOLO(HERE / 'runs/tiles/weights/best.pt')
for r in m.predict(HERE / 'real', imgsz=640, conf=0.25, agnostic_nms=True, device='cpu', save=True, save_txt=True, save_conf=True,
                   project=str(HERE / 'runs'), name='real', exist_ok=True, verbose=False, line_width=2):
    flowers = [b for b in r.boxes if m.names[int(b.cls)].startswith('flower')]
    print(Path(r.path).name, len(r.boxes), 'flowers:', ' '.join(f"{m.names[int(b.cls)]}@({float(b.xywhn[0][0]):.2f},{float(b.xywhn[0][1]):.2f})" for b in flowers))
