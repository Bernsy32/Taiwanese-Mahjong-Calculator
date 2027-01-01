"""Merge the downloaded Roboflow sets into one YOLO dataset using the calculator's tile codes.

Classes 0-33 match src/scoring/tiles.ts (0-8 萬, 9-17 筒, 18-26 索, 27-30 東南西北, 31 中, 32 發, 33 白);
34-41 are flowers 1-8. Images are hard-linked, not copied. Run: .venv/Scripts/python prepare.py
"""
import os
import shutil
from pathlib import Path

ROOT = Path(__file__).parent / 'datasets'
OUT = ROOT / 'merged'

NAMES = [f'{n}m' for n in range(1, 10)] + [f'{n}p' for n in range(1, 10)] + [f'{n}s' for n in range(1, 10)] \
    + ['east', 'south', 'west', 'north', 'zhong', 'fa', 'bai'] + [f'flower{n}' for n in range(1, 9)]


def merged_map(name: str) -> int:
    kind, n = name[0], int(name[1:])
    if kind == 'f': return 33 + n
    if kind in 'mps': return 'mps'.index(kind) * 9 + n - 1
    return {1: 27, 2: 28, 3: 29, 4: 30, 5: 33, 6: 32, 7: 31}[n]  # z5 白, z6 發, z7 中


def mahjong_data_map(name: str) -> int:
    suit, n = int(name[0]), int(name[1])
    if suit == 1: return 18 + n - 1   # 索
    if suit == 2: return 9 + n - 1    # 筒
    if suit == 3: return n - 1        # 萬
    return {1: 27, 2: 28, 3: 29, 4: 30, 5: 31, 6: 32, 7: 33}[n]  # 45 中, 46 發, 47 白


CALVIN_FLOWERS = {'springflower': 34, 'summerflower': 35, 'fallflower': 36, 'winterflower': 37,
                  'Plumflower': 38, 'Orchidflower': 39, 'Chrysanthemumflower': 40, 'Bambooflower': 41}


def calvin_map(name: str) -> int:
    """Calvin Hsu's Mahjong v4 (Taiwanese set, close-ups, all 8 flowers)."""
    if name in CALVIN_FLOWERS: return CALVIN_FLOWERS[name]
    for kind, base in (('character', 0), ('dot', 9), ('bamboo', 18)):
        if name.startswith(kind): return base + int(name[len(kind):]) - 1
    return {'windeast': 27, 'windsouth': 28, 'windwest': 29, 'windnorth': 30,
            'dragonred': 31, 'dragongreen': 32, 'dragonwhite': 33}[name]


SOURCES = [
    # (folder, mapper, {source split: output split}, repeat)
    ('Mahjong-Tiles-Merged.v1i.yolov8', merged_map, {'train': 'train', 'valid': 'val', 'test': 'test'}, 1),
    ('mahjong_data.v3i.yolov8', mahjong_data_map, {'train': 'train'}, 1),
    ('Mahjong.v4i.yolov8', calvin_map, {'train': 'train', 'valid': 'val', 'test': 'test'}, 1),
    # The user's own table photos (own_labels.py, already in these class codes), repeated so they weigh more.
    ('own', None, {'.': 'train'}, 8),
]


def names_of(folder: Path) -> list[str]:
    line = next(l for l in (folder / 'data.yaml').read_text(encoding='utf-8').splitlines() if l.startswith('names:'))
    return [s.strip().strip("'\"") for s in line.split('[', 1)[1].rsplit(']', 1)[0].split(',')]


def main() -> None:
    if OUT.exists(): shutil.rmtree(OUT)
    counts = [0] * len(NAMES)
    for folder_name, mapper, splits, repeat in SOURCES:
        folder = ROOT / folder_name
        remap = [mapper(n) for n in names_of(folder)] if mapper else list(range(len(NAMES)))
        tag = folder_name.split('.')[0]
        for src, dst in splits.items():
            (OUT / dst / 'images').mkdir(parents=True, exist_ok=True)
            (OUT / dst / 'labels').mkdir(parents=True, exist_ok=True)
            for img in (folder / src / 'images').iterdir():
                lab = folder / src / 'labels' / (img.stem + '.txt')
                if not lab.exists(): continue
                rows = []
                for line in lab.read_text().split('\n'):
                    parts = line.split()
                    if len(parts) != 5: continue  # skip empty lines and polygon labels
                    c = remap[int(parts[0])]
                    counts[c] += repeat
                    rows.append(' '.join([str(c), *parts[1:]]))
                if not rows: continue
                for r in range(repeat):
                    name = f'{tag}_{img.name}' if repeat == 1 else f'{tag}{r}_{img.name}'
                    os.link(img, OUT / dst / 'images' / name)
                    (OUT / dst / 'labels' / (Path(name).stem + '.txt')).write_text('\n'.join(rows) + '\n')
    (OUT / 'data.yaml').write_text(
        f'path: {OUT.as_posix()}\ntrain: train/images\nval: val/images\ntest: test/images\n'
        f'nc: {len(NAMES)}\nnames: {NAMES}\n', encoding='utf-8')
    for split in ('train', 'val', 'test'):
        print(split, len(list((OUT / split / 'images').glob('*'))), 'images')
    print(' '.join(f'{n}:{c}' for n, c in zip(NAMES, counts)))


if __name__ == '__main__':
    main()
