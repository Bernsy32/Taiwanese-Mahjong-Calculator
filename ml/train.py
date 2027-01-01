"""Train the tile detector on the merged set (CPU).

Run: .venv/Scripts/python train.py [hours] [start weights] [run name]
`time` caps training at that many hours and fits the learning-rate schedule to it.
Start from yolo11n.pt for a fresh model, or from an earlier best.pt to fine-tune it on new data.
Results land in ml/runs/<run name>/ (weights/best.pt).
"""
import sys
from pathlib import Path

from ultralytics import YOLO

HERE = Path(__file__).parent

if __name__ == '__main__':
    hours = float(sys.argv[1]) if len(sys.argv) > 1 else 9
    start = sys.argv[2] if len(sys.argv) > 2 else 'yolo11n.pt'
    name = sys.argv[3] if len(sys.argv) > 3 else 'tiles'
    YOLO(start).train(
        data=str(HERE / 'datasets' / 'merged' / 'data.yaml'),
        imgsz=640, batch=16, workers=4, device='cpu', time=hours, patience=30,
        fliplr=0.0,  # mirrored tiles don't exist (mirrored 七萬 etc. would confuse classes)
        project=str(HERE / 'runs'), name=name, exist_ok=True, plots=True,
    )
