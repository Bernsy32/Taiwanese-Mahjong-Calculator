"""Turn ml/runs/real predictions into training labels for ml/datasets/own, with the flower classes corrected by hand.

FIX maps (image stem, approx centre x, centre y) -> correct class id (34 = flower1 ... 41 = flower8).
"""
import shutil
from pathlib import Path
HERE = Path(__file__).parent
SRC, OUT = HERE / 'runs/real', HERE / 'datasets/own'
F = lambda n: 33 + n
FIX = {
    '30a592cb-image': [(0.50, 0.36, F(1))],                       # 春1
    '7a05ab7a-image': [(0.18, 0.33, F(2))],                       # 夏2 upside down
    '913ba6dc-image': [(0.37, 0.29, F(3)), (0.30, 0.29, F(5))],   # 秋3, 梅1
    '92c5147b-image': [(0.53, 0.48, F(5)), (0.52, 0.83, F(7))],   # 梅1, 菊3
    'a3822ca1-image': [(0.66, 0.09, F(3))],                       # 秋3
}
(OUT / 'images').mkdir(parents=True, exist_ok=True); (OUT / 'labels').mkdir(parents=True, exist_ok=True)
for lab in (SRC / 'labels').glob('*.txt'):
    rows = []
    for line in lab.read_text().split('\n'):
        p = line.split()
        if len(p) < 5: continue
        c, x, y = int(p[0]), float(p[1]), float(p[2])
        for fx, fy, fc in FIX.get(lab.stem, []):
            if abs(x - fx) < 0.03 and abs(y - fy) < 0.03: c = fc
        rows.append(' '.join([str(c), *p[1:5]]))
    (OUT / 'labels' / lab.name).write_text('\n'.join(rows) + '\n')
    shutil.copy(HERE / 'real' / (lab.stem + '.jpg'), OUT / 'images' / (lab.stem + '.jpg'))
    print(lab.stem, len(rows), sorted(int(r.split()[0]) for r in rows if int(r.split()[0]) >= 34))
