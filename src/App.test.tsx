// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import App from './App';

afterEach(cleanup);

const palette = () => document.querySelector('.palette') as HTMLElement;
const tap = (name: string, n = 1) => { for (let i = 0; i < n; i++) fireEvent.click(within(palette()).getByLabelText(name)); };

it('one screen: enter tiles, last tile wins, result updates live, toggle 明', () => {
  render(<App />);
  tap('中', 3); tap('發', 3); tap('白', 3);
  ['一萬', '二萬', '三萬', '四萬', '伍萬', '六萬'].forEach(n => tap(n));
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

it('hand: suits in entry order, 1–9 within a suit; tapping picks the winning tile without removing it; × removes', () => {
  render(<App />);
  tap('伍萬'); tap('東'); tap('一筒'); tap('二萬');
  const hand = () => Array.from(document.querySelectorAll('.hand .tile')) as HTMLElement[];
  expect(hand().map(b => b.getAttribute('aria-label'))).toEqual(['二萬', '伍萬', '東', '一筒']);
  expect(hand()[0].className).toContain('win');           // last entered (二萬) wins by default
  fireEvent.click(screen.getByLabelText('Remove 二萬'));
  expect(hand()[2].className).toContain('win');           // then the new last tile, 一筒
  fireEvent.click(hand()[0]);
  expect(hand().length).toBe(3);
  expect(hand()[0].className).toContain('win');
  fireEvent.click(screen.getByLabelText('Remove 東'));
  expect(hand().map(b => b.getAttribute('aria-label'))).toEqual(['伍萬', '一筒']);
  expect(hand()[0].className).toContain('win');
});

it('筒 and 索 are drawn, 萬 stays text', () => {
  render(<App />);
  expect(within(palette()).getByLabelText('一筒').querySelector('svg')).toBeTruthy();
  expect(within(palette()).getByLabelText('九索').querySelector('svg')).toBeTruthy();
  expect(within(palette()).getByLabelText('伍萬').textContent).toBe('伍萬');
});

it('each fan item has a ? that shows its explanation', () => {
  render(<App />);
  tap('一萬', 3); tap('二萬', 3); tap('三萬', 3);
  ['四萬', '伍萬', '六萬', '七萬', '八萬'].forEach(n => tap(n)); tap('九萬', 3);
  const btn = screen.getByLabelText('What is 清一色?');
  expect(document.body.textContent).not.toContain('全手只有一門花色');
  fireEvent.click(btn);
  expect(document.body.textContent).toContain('全手只有一門花色');
  fireEvent.click(btn);
  expect(document.body.textContent).not.toContain('全手只有一門花色');
});

it('honours keep entry order', () => {
  render(<App />);
  tap('中'); tap('東'); tap('三萬'); tap('北'); tap('一萬');
  const hand = Array.from(document.querySelectorAll('.hand .tile')).map(b => b.getAttribute('aria-label'));
  expect(hand).toEqual(['中', '東', '北', '一萬', '三萬']);
});

it('a 明 mark that no longer fits after editing tiles does not block the other toggles', () => {
  render(<App />);
  tap('中', 3); tap('發', 3); tap('白', 3);
  ['一萬', '二萬', '三萬', '四萬', '伍萬', '六萬'].forEach(n => tap(n));
  tap('九萬', 2);
  const zhong = Array.from(document.querySelectorAll('.group')).find(g => g.textContent!.startsWith('中中中'))!;
  fireEvent.click(within(zhong as HTMLElement).getByText('暗'));   // mark the 中 pung 明
  expect(screen.getAllByText('明').length).toBe(1);
  for (let i = 0; i < 3; i++) fireEvent.click(screen.getAllByLabelText('Remove 中')[0]);
  tap('東', 3);                                           // 中中中 replaced by 東東東
  expect(screen.queryAllByText('明').length).toBe(0);     // the 中 mark is gone with the tiles
  fireEvent.click(screen.getAllByText('暗')[0]);          // marking another set still works
  expect(screen.getAllByText('明').length).toBe(1);
});

it('番數表 lists every fan item and closes', () => {
  render(<App />);
  fireEvent.click(screen.getByText('番數表'));
  const sheet = screen.getByRole('dialog');
  expect(within(sheet).getByText('間間胡')).toBeTruthy();
  expect(within(sheet).getByText('2n+1')).toBeTruthy();
  fireEvent.click(within(sheet).getByLabelText('Close'));
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('番數表 search filters the list', () => {
  render(<App />);
  fireEvent.click(screen.getByText('番數表'));
  const sheet = screen.getByRole('dialog');
  fireEvent.change(within(sheet).getByLabelText('Search'), { target: { value: '姊妹' } });
  expect(within(sheet).getByText('三大姊妹')).toBeTruthy();
  expect(within(sheet).queryByText('間間胡')).toBeNull();
  fireEvent.change(within(sheet).getByLabelText('Search'), { target: { value: 'zzz' } });
  expect(within(sheet).getByText('找不到「zzz」')).toBeTruthy();
});

it('on Android the photo button opens a Take Photo / Photo Library menu', () => {
  const ua = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Linux; Android 14)');
  render(<App />);
  expect(screen.queryByRole('menu')).toBeNull();
  fireEvent.click(screen.getByText('📷 Upload Photo'));
  const menu = screen.getByRole('menu');
  expect(within(menu).getAllByRole('menuitem').map(b => b.textContent)).toEqual(['📷 Take Photo', '🖼️ Photo Library']);
  expect(document.querySelector('input[type=file][capture]')).toBeTruthy();
  expect(document.querySelector('input[type=file]:not([capture])')).toBeTruthy();
  ua.mockRestore();
});

it('elsewhere the photo button goes straight to the phone’s own picker', () => {
  render(<App />);
  const library = document.querySelector<HTMLInputElement>('input[type=file]:not([capture])')!;
  const click = vi.spyOn(library, 'click').mockImplementation(() => {});
  fireEvent.click(screen.getByText('📷 Upload Photo'));
  expect(click).toHaveBeenCalled();
  expect(screen.queryByRole('menu')).toBeNull();
});

it('the ? next to Teach my flowers opens the instructions', () => {
  render(<App />);
  fireEvent.click(screen.getByLabelText('How to teach your flowers'));
  const dialog = screen.getByRole('dialog', { name: 'How to teach your flowers' });
  expect(within(dialog).getByText(/春 夏 秋 冬/)).toBeTruthy();
  fireEvent.click(within(dialog).getByLabelText('Close'));
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('the API key settings stay hidden until the API key link is tapped', () => {
  render(<App />);
  expect(screen.queryByLabelText(/Anthropic API key/)).toBeNull();
  fireEvent.click(screen.getByText(/^API key/));
  expect(screen.getByLabelText(/Anthropic API key/)).toBeTruthy();
});

it('莊 and 拉莊 count in the total fan', () => {
  render(<App />);
  tap('中', 3); tap('發', 3); tap('白', 3);
  ['一萬', '二萬', '三萬', '四萬', '伍萬', '六萬', '九萬', '九萬'].forEach(n => tap(n));
  const total = () => document.querySelector('tfoot')!.textContent;
  expect(total()).toContain('128');
  fireEvent.click(screen.getByRole('button', { name: '莊' }));
  expect(document.querySelector('tbody')!.textContent).toContain('莊');
  expect(total()).toContain('129');
  fireEvent.change(screen.getByLabelText('拉莊'), { target: { value: '2' } });
  expect(document.querySelector('tbody')!.textContent).toContain('拉莊 連2');
  expect(total()).toContain('133');
});

it('on 自摸, 莊 counts in the total only when I am the dealer', () => {
  render(<App />);
  tap('中', 3); tap('發', 3); tap('白', 3);
  ['一萬', '二萬', '三萬', '四萬', '伍萬', '六萬', '九萬', '九萬'].forEach(n => tap(n));
  fireEvent.click(screen.getByLabelText('自摸'));
  const total = Number(document.querySelector('tfoot td.num')!.textContent);
  expect(screen.getByText(/on the dealer's payment only/)).toBeTruthy();   // someone else is dealer
  expect(document.querySelector('tbody')!.textContent).not.toContain('莊');
  fireEvent.click(screen.getByRole('button', { name: '莊' }));             // I am the dealer
  expect(document.querySelector('tbody')!.textContent).toContain('莊');
  expect(Number(document.querySelector('tfoot td.num')!.textContent)).toBe(total + 1);
});
