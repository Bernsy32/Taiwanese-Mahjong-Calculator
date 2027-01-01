"""Train the tile detector on the merged set (CPU). Run: .venv/Scripts/python train.py [hours]

`time` caps training at that many hours and fits the learning-rate schedule to it.
Results land in ml/runs/tiles/ (weights/best.pt).
"""
import sys
from pathlib import Path

from ultralytics import YOLO

HERE = Path(__file__).parent

if __name__ == '__main__':
    hours = float(sys.argv[1]) if len(sys.argv) > 1 else 9
    YOLO('yolo11n.pt').train(
        data=str(HERE / 'datasets' / 'merged' / 'data.yaml'),
        imgsz=640, batch=16, workers=4, device='cpu', time=hours, patience=30,
        fliplr=0.0,  # mirrored tiles don't exist (mirrored 七萬 etc. would confuse classes)
        project=str(HERE / 'runs'), name='tiles', exist_ok=True, plots=True,
    )
