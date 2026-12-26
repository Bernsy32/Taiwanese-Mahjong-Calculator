// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import App from './App';

afterEach(cleanup);

const palette = () => document.querySelector('.palette') as HTMLElement;
const tap = (name: string, n = 1) => { for (let i = 0; i < n; i++) fireEvent.click(within(palette()).getByLabelText(name)); };

it('one screen: enter tiles, last tile wins, result updates live, toggle 明', () => {
  render(<App />);
  tap('中', 3); tap('發', 3); tap('白', 3);
  ['一萬', '二萬', '三萬', '四萬', '五萬', '六萬'].forEach(n => tap(n));
  tap('九萬');
  expect(document.querySelector('tfoot')).toBeNull();   // 16 tiles: no result yet
  tap('八萬');                                           // a mistake…
  fireEvent.click(screen.getByText('⌫ Delete'));         // …taken back
  tap('九萬');                                           // the winning tile, entered last
  expect(document.querySelector('tfoot')!.textContent).toContain('128');

  fireEvent.click(screen.getAllByText('暗')[0]);          // the 中 pung was on the table
  expect(screen.getAllByText('明').length).toBe(1);
  expect(document.querySelector('tbody')!.textContent).not.toContain('門清');
});

it('hand keeps entry order; tapping picks the winning tile without removing it; × removes', () => {
  render(<App />);
  tap('五萬'); tap('東'); tap('一筒');
  const hand = () => Array.from(document.querySelectorAll('.hand .tile')) as HTMLElement[];
  expect(hand().map(b => b.getAttribute('aria-label'))).toEqual(['五萬', '東', '一筒']);
  expect(hand()[2].className).toContain('win');           // last entered wins by default
  fireEvent.click(hand()[0]);
  expect(hand().length).toBe(3);
  expect(hand()[0].className).toContain('win');
  fireEvent.click(screen.getByLabelText('Remove 東'));
  expect(hand().map(b => b.getAttribute('aria-label'))).toEqual(['五萬', '一筒']);
  expect(hand()[0].className).toContain('win');
});

it('筒 and 索 are drawn, 萬 stays text', () => {
  render(<App />);
  expect(within(palette()).getByLabelText('一筒').querySelector('svg')).toBeTruthy();
  expect(within(palette()).getByLabelText('九索').querySelector('svg')).toBeTruthy();
  expect(within(palette()).getByLabelText('五萬').textContent).toBe('五萬');
});
