import { describe, expect, it } from 'vitest';
import { teachingOrder } from './flowers';
import type { Box } from './layout';

const box = (cls: number, x: number, y: number): Box => ({ cls, conf: 0.9, x, y, w: 50, h: 70 });

describe('teachingOrder', () => {
  it('orders 8 tiles in a row left to right, whatever the model called them', () => {
    const row = [5, 1, 7, 0, 3, 6, 2, 4].map(i => box(i === 0 ? 3 : 34 + (i % 8), 100 + i * 60, 200 + (i % 2) * 5));
    expect(teachingOrder(row)!.map(b => b.x)).toEqual([100, 160, 220, 280, 340, 400, 460, 520]);
  });

  it('orders a column top to bottom', () => {
    const col = [3, 0, 2, 1, 7, 5, 6, 4].map(i => box(34, 300, 100 + i * 80));
    expect(teachingOrder(col)!.map(b => b.y)).toEqual([100, 180, 260, 340, 420, 500, 580, 660]);
  });

  it('refuses anything but 8 tiles', () => {
    expect(teachingOrder([1, 2, 3].map(i => box(34, i * 60, 0)))).toBeNull();
  });
});
