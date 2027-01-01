import {
  type Flower, type Tile, TILE_COUNT, flowerNumber, isDragon, isHonour, isRedFlower, isTerminal,
  isTerminalOrHonour, isWind, numOf, suitOf, toCounts,
} from './tiles';
import {
  type Group, groupTiles, isLugu, isSixteenUnrelated, isThirteenOrphans, standardSplits, suitNumbers,
} from './decompose';

export interface Meld {
  kind: 'chow' | 'pung' | 'minkong' | 'ankong';
  /** Lowest tile of a chow; the tile itself otherwise. */
  tile: Tile;
}

/** Things the tiles cannot show. All optional. */
export interface Situation {
  heavenly?: boolean;        // 天胡
  earthly?: boolean;         // 地胡
  human?: boolean;           // 人胡
  within7?: boolean;         // 七隻內
  within10?: boolean;        // 十隻內
  riverBottom?: boolean;     // 河底撈魚 (self-draw among the last four tiles)
  seaBottom?: boolean;       // 海底撈魚 (self-draw of the last tile)
  kongDraw?: number;         // 槓上摸: number of kongs (0 = no)
  kongFlowerDraw?: boolean;  // 槓上花上摸
  robKong?: number;          // 搶槓: number of kongs (0 = no)
  flowerDraw?: number;       // 花上摸: number of flowers (0 = no)
  flowerKongDraw?: boolean;  // 花上槓上摸
  doubleWin?: boolean;       // 一炮雙響
  tripleWin?: boolean;       // 一炮三響
  oneRobsSeven?: boolean;    // 一搶七
  sevenRobsOne?: boolean;    // 七搶一
}

export interface HandInput {
  /** Every tile not in a declared meld, including the winning tile. */
  concealed: Tile[];
  melds: Meld[];
  winTile: Tile;
  selfDrawn: boolean;
  /** 0=東 1=南 2=西 3=北 */
  seatWind: number;
  roundWind: number;
  flowers: Flower[];
  /** 見光: copies of a tile seen outside your own hand (discards, other players' melds). */
  seen?: Partial<Record<Tile, number>>;
  situation?: Situation;
}

export interface ScoreItem { name: string; fan: number; count: number }

export interface ScoreResult {
  ok: boolean;
  error?: string;
  items: ScoreItem[];
  total: number;
  /** Tiles the hand was waiting on before the winning tile. */
  waits: Tile[];
  /** How the best-scoring reading grouped the hand (sets then the pair); empty for special hands. */
  groups: Group[];
  /** Name of the special shape (嚦咕嚦咕, 十六不搭, 十三么, or an instant win), if that scored best. */
  special?: string;
}

/** Rule 9 and the sheet's 不計 notes: when the key is scored, the listed items are not. */
const REPLACES: Record<string, string[]> = {
  天胡: ['門清一摸五', '七隻內', '十隻內'],
  地胡: ['門清', '七隻內', '十隻內'],
  人胡: ['門清一摸五', '七隻內', '十隻內'],
  門清一摸五: ['門清', '自摸'],
  大平胡: ['無字花', '無字', '無花'],
  無字花: ['無字', '無花'],
  斷么: ['無字'],
  清一色: ['混一色', '缺一門', '無字'],
  混一色: ['缺一門'],
  綠一色: ['混一色', '清一色', '缺一門'],
  藍一色: ['混一色', '清一色', '缺一門'],
  字一色: ['對對胡', '混一色', '不正字', '正字', '雙番字', '三元牌'],
  大三元: ['小三元', '三元牌'],
  小三元: ['三元牌'],
  大四喜: ['小四喜', '大三風', '小三風', '不正字', '正字', '雙番字'],
  小四喜: ['大三風', '小三風', '不正字', '正字', '雙番字'],
  大三風: ['小三風', '不正字', '正字', '雙番字'],
  小三風: ['不正字', '正字', '雙番字'],
  大五門齊: ['小五門齊'],
  小七門齊: ['小五門齊', '大五門齊'],
  大七門齊: ['小七門齊', '小五門齊', '大五門齊'],
  全么: ['對對胡', '全帶么', '混帶么', '對碰'],
  花么: ['對對胡', '混帶么', '對碰'],
  間間胡: ['對對胡', '門清', '門清一摸五', '自摸', '兩暗間', '三暗間', '四暗間', '五暗間', '對碰'],
  暗龍: ['明龍', '老少上', '雙老少上'],
  明龍: ['老少上', '雙老少上'],
  四般高: ['四歸四（明）', '四歸四（暗）'],
  全求: ['獨獨'],
  半求: ['獨獨', '自摸'],
  海底撈月: ['海底撈魚', '河底撈魚', '自摸'],
  海底撈魚: ['河底撈魚', '自摸'],
  河底撈魚: ['自摸'],
  '槓上摸（一槓）': ['自摸'], '槓上摸（兩槓）': ['自摸'], '槓上摸（三槓）': ['自摸'], '槓上摸（四槓以上）': ['自摸'],
  槓上花上摸: ['自摸'],
  '花上摸（一花）': ['自摸'], '花上摸（兩花）': ['自摸'], '花上摸（三花）': ['自摸'], '花上摸（四花以上）': ['自摸'],
  花上槓上摸: ['自摸'],
};

const FLOWER_ITEMS = new Set(['無花', '不正花', '正花', '一台草', '一台花']);

class Items {
  list: ScoreItem[] = [];
  add(name: string, fan: number, count = 1) {
    if (count <= 0) return;
    const hit = this.list.find(i => i.name === name);
    if (hit) hit.count += count;
    else this.list.push({ name, fan, count });
  }
  has(name: string) { return this.list.some(i => i.name === name); }
  merge(other: Items) { for (const i of other.list) this.add(i.name, i.fan, i.count); return this; }
}

const totalOf = (items: ScoreItem[]) => items.reduce((a, i) => a + i.fan * i.count, 0);

function resolve(items: Items, flowerCount: number): ScoreItem[] {
  const present = new Set(items.list.map(i => i.name));
  const removed = new Set<string>();
  for (const name of present) for (const r of REPLACES[name] ?? []) removed.add(r);
  let list = items.list.filter(i => !removed.has(i.name));
  // 雞胡: nothing scores apart from flower items.
  if (list.every(i => FLOWER_ITEMS.has(i.name))) {
    if (flowerCount === 0) list = [{ name: '大雞胡', fan: 15, count: 1 }];
    else list = [{ name: '小雞胡', fan: 10, count: 1 }, ...list];
  }
  return list;
}

const tiered = (n: number, names: [string, number][]) => names[Math.min(n, names.length) - 1];

function meldGroup(m: Meld): Group {
  const kind = m.kind === 'chow' ? 'chow' : m.kind === 'pung' ? 'pung' : 'kong';
  const concealedKong = m.kind === 'ankong';
  return { kind, tile: m.tile, declared: true, concealedKong, hasWin: false, exposed: !concealedKong };
}

function meldTiles(melds: Meld[]): Tile[] {
  return melds.flatMap(m => groupTiles(meldGroup(m)));
}

/** Items that depend on the tiles as a whole, not on how they split into sets. */
function handItems(h: HandInput, all: Tile[], waits: Tile[], special: boolean): Items {
  const it = new Items();
  const sit = h.situation ?? {};
  const hasHonour = all.some(isHonour);
  const noFlower = h.flowers.length === 0;

  // 字/花
  if (!hasHonour) it.add('無字', 1);
  if (noFlower) it.add('無花', 1);
  if (!hasHonour && noFlower) it.add('無字花', 5);
  const seatNum = h.seatWind + 1;
  const left = new Set(h.flowers);
  for (const red of [true, false]) {
    const set = [1, 2, 3, 4].map(n => (red ? n : n + 4));
    if (set.every(f => left.has(f))) { it.add('一台花', 15); set.forEach(f => left.delete(f)); }
  }
  if ([1, 2, 3, 4].every(n => [...left].some(f => flowerNumber(f) === n))) {
    it.add('一台草', 8);
    for (let n = 1; n <= 4; n++) left.delete([...left].find(f => flowerNumber(f) === n)!);
  }
  for (const f of left) {
    if (flowerNumber(f) === seatNum) it.add('正花', 2); else it.add('不正花', 1);
  }

  // 胡牌形式 (tile-level)
  if (h.selfDrawn) it.add('自摸', 1);
  // Kongs (明 or 暗) do not break 門清; only 上 and 碰 do (house rule, 2026-12-28).
  const open = h.melds.some(m => m.kind === 'chow' || m.kind === 'pung');
  if (!special && !open) it.add(h.selfDrawn ? '門清一摸五' : '門清', h.selfDrawn ? 7 : 5);
  if (waits.length === 1) it.add('獨獨', 2);

  // 四絕 / 八絕: the winning tile was the last copy; never on self-draw or 搶槓.
  const own = toCounts(all);
  const seen = (t: Tile) => h.seen?.[t] ?? 0;
  const lastCopy = own[h.winTile] - 1 + seen(h.winTile) >= 3;
  if (!h.selfDrawn && !sit.robKong && lastCopy) {
    if (waits.length === 1) it.add('四絕', 5);
    else if (waits.length === 2) {
      const other = waits.find(w => w !== h.winTile)!;
      if (own[other] + seen(other) >= 4) it.add('八絕', 10);
    }
  }

  // 顏色
  const suits = new Set(all.filter(t => !isHonour(t)).map(suitOf));
  // 缺一門 doesn't count with any 番字 (a wind or dragon pung/kong); an honour pair is fine (house rule, 2026-12-31).
  const honourSet = own.some((n, t) => isHonour(t) && n >= 3);
  if (suits.size === 2 && !honourSet) it.add('缺一門', 5);
  if (suits.size === 1) it.add(hasHonour ? '混一色' : '清一色', hasHonour ? 30 : 60);
  if (suits.size === 0) it.add('字一色', 120);
  const green = new Set([19, 20, 21, 23, 25, 32]);
  if (all.every(t => green.has(t))) it.add('綠一色', 100);
  if (all.every(t => isWind(t) || t === 33 || t === 16)) it.add('藍一色', 120);
  if (all.every(t => !isTerminalOrHonour(t))) it.add('斷么', 5);

  // 情況
  if (sit.heavenly) it.add('天胡', 120);
  if (sit.earthly) it.add('地胡', 100);
  if (sit.human) it.add('人胡', 80);
  if (sit.within7) it.add('七隻內', 30);
  else if (sit.within10) it.add('十隻內', 15);
  if (sit.seaBottom && h.selfDrawn) {
    if (h.winTile === 9) it.add('海底撈月', 40); else it.add('海底撈魚', 20);
  } else if (sit.riverBottom && h.selfDrawn) it.add('河底撈魚', 10);
  if (sit.kongDraw) { const [n, f] = tiered(sit.kongDraw, [['槓上摸（一槓）', 10], ['槓上摸（兩槓）', 30], ['槓上摸（三槓）', 60], ['槓上摸（四槓以上）', 120]]); it.add(n, f); }
  if (sit.kongFlowerDraw) it.add('槓上花上摸', 20);
  if (sit.robKong) { const [n, f] = tiered(sit.robKong, [['搶槓（一槓）', 10], ['搶槓（兩槓）', 30], ['搶槓（三槓）', 60], ['搶槓（四槓以上）', 120]]); it.add(n, f); }
  if (sit.flowerDraw) { const [n, f] = tiered(sit.flowerDraw, [['花上摸（一花）', 5], ['花上摸（兩花）', 10], ['花上摸（三花）', 30], ['花上摸（四花以上）', 60]]); it.add(n, f); }
  if (sit.flowerKongDraw) it.add('花上槓上摸', 20);
  if (sit.tripleWin) it.add('一炮三響', 10);
  else if (sit.doubleWin) it.add('一炮雙響', 5);
  return it;
}

type Cat = 'm' | 'p' | 's' | 'dragon' | 'wind';
const catOf = (t: Tile): Cat => (isDragon(t) ? 'dragon' : isWind(t) ? 'wind' : (['m', 'p', 's'] as const)[suitOf(t)]);

/** Items that depend on a particular split into five sets + a pair. */
function setItems(h: HandInput, sets: Group[], pair: Group, all: Tile[], waits: Tile[]): Items {
  const it = new Items();
  const groups = [...sets, pair];
  const pungs = sets.filter(s => s.kind !== 'chow');
  const chows = sets.filter(s => s.kind === 'chow');
  const hasHonour = all.some(isHonour);

  // 字類
  for (const s of pungs) {
    if (isWind(s.tile)) {
      const w = s.tile - 27;
      if (w === h.seatWind && w === h.roundWind) it.add('雙番字', 5);
      else if (w === h.seatWind || w === h.roundWind) it.add('正字', 2);
      else it.add('不正字', 1);
    } else if (isDragon(s.tile)) it.add('三元牌', 2);
  }

  // 平胡
  if (chows.length === 5) {
    // House rule (confirmed 2026-12-27): the sheet's 一飛 condition is ignored; the wait shape does not matter.
    const ok = [!hasHonour, h.flowers.length === 0, !h.selfDrawn].filter(Boolean).length;
    if (ok === 3) it.add('大平胡', 15);
    else if (ok === 2) it.add('小平胡', 5);
  }

  // 等牌形式
  const win = groups.find(g => g.hasWin);
  if (win && waits.length > 1) {
    if (win.kind === 'pung') it.add('對碰', 1);
    else if (win.kind === 'pair') it.add('假獨', 1);
    else if (win.kind === 'chow') {
      const pos = h.winTile - win.tile;
      const edge = (numOf(win.tile) === 1 && pos === 2) || (numOf(win.tile) === 7 && pos === 0);
      if (pos === 1 || edge) it.add('假獨', 1);
    }
  }
  if (!isHonour(pair.tile) && [2, 5, 8].includes(numOf(pair.tile))) it.add('將眼', 1);

  // 五門齊 / 七門齊
  const setCats = new Set(sets.map(s => catOf(s.tile)));
  let fiveGates = '';
  if (setCats.size === 5) fiveGates = '大';
  else if (setCats.size === 4 && !setCats.has(catOf(pair.tile))) fiveGates = '小';
  if (fiveGates) {
    const red = h.flowers.some(isRedFlower), blue = h.flowers.some(f => !isRedFlower(f));
    if (red && blue) it.add(`${fiveGates}七門齊`, fiveGates === '大' ? 20 : 15);
    else it.add(`${fiveGates}五門齊`, fiveGates === '大' ? 10 : 5);
  }

  // 求類
  if (sets.every(s => s.declared && !s.concealedKong) && pair.hasWin) {
    it.add(h.selfDrawn ? '半求' : '全求', h.selfDrawn ? 10 : 15);
  }

  // 對對胡
  const allPung = chows.length === 0;
  if (allPung) it.add('對對胡', 30);

  // 槓類
  const kongs = sets.filter(s => s.kind === 'kong');
  const ankong = kongs.filter(k => k.concealedKong).length;
  if (kongs.length === 1) it.add(ankong ? '暗槓' : '明槓', ankong ? 2 : 1);
  if (kongs.length === 2) {
    if (ankong === 2) it.add('雙暗槓', 8); else if (ankong === 1) it.add('陰陽槓', 6); else it.add('雙明槓', 4);
  }
  if (kongs.length >= 3) { const [n, f] = tiered(kongs.length - 2, [['三槓', 20], ['四槓', 40], ['五槓', 60]]); it.add(n, f); }

  // 暗間 (every kong counts)
  const hidden = pungs.filter(s => s.kind === 'kong' || !s.exposed).length;
  if (hidden >= 2) { const [n, f] = tiered(hidden - 1, [['兩暗間', 5], ['三暗間', 30], ['四暗間', 60], ['五暗間', 100]]); it.add(n, f); }
  // Kongs (明 or 暗) do not break 門清; only 上 and 碰 do (house rule, 2026-12-28).
  const open = h.melds.some(m => m.kind === 'chow' || m.kind === 'pung');
  if (h.selfDrawn && !open && allPung) it.add('間間胡', 120);

  // 三元四喜
  const dragonPungs = pungs.filter(s => isDragon(s.tile)).length;
  const windPungs = pungs.filter(s => isWind(s.tile)).length;
  if (dragonPungs === 3) it.add('大三元', 60);
  else if (dragonPungs === 2 && isDragon(pair.tile)) it.add('小三元', 30);
  if (windPungs === 4) it.add('大四喜', 120);
  else if (windPungs === 3 && isWind(pair.tile)) it.add('小四喜', 80);
  else if (windPungs === 3) it.add('大三風', 40);
  else if (windPungs === 2 && isWind(pair.tile)) it.add('小三風', 20);

  // 么類
  const hasTerminal = all.some(isTerminal);
  if (allPung && all.every(isTerminal)) it.add('全么', 120);
  else if (allPung && all.every(isTerminalOrHonour) && hasHonour && hasTerminal) it.add('花么', 60);
  const allGroupsTerminal = groups.every(g => groupTiles(g).some(isTerminal));
  const allGroupsTermOrHonour = groups.every(g => groupTiles(g).some(isTerminalOrHonour));
  if (allGroupsTerminal && !hasHonour) it.add('全帶么', 20);
  else if (allGroupsTermOrHonour && hasHonour && hasTerminal) it.add('混帶么', 10);

  // 兄弟 (same number, different suits, pungs)
  const suitedPungs = pungs.filter(s => !isHonour(s.tile));
  for (let n = 1; n <= 9; n++) {
    const ps = suitedPungs.filter(s => numOf(s.tile) === n);
    const pairMatch = !isHonour(pair.tile) && numOf(pair.tile) === n && !ps.some(s => suitOf(s.tile) === suitOf(pair.tile));
    if (ps.length >= 3) it.add('三大兄弟', 20);
    else if (ps.length === 2 && pairMatch) it.add('三小兄弟', 10);
    else if (ps.length === 2) it.add('兩兄弟', 3);
  }

  // 姊妹 (same suit, consecutive pungs)
  for (let s = 0; s < 3; s++) {
    const nums = new Set(suitedPungs.filter(p => suitOf(p.tile) === s).map(p => numOf(p.tile)));
    for (let start = 1; start <= 9; start++) {
      if (!nums.has(start) || nums.has(start - 1)) continue;
      let end = start;
      while (nums.has(end + 1)) end++;
      const len = end - start + 1;
      const ext = !isHonour(pair.tile) && suitOf(pair.tile) === s && (numOf(pair.tile) === start - 1 || numOf(pair.tile) === end + 1);
      const table: Record<string, [string, number]> = {
        '2': ['兩姊妹', 3], '2+': ['三小姊妹', 10], '3': ['三大姊妹', 20], '3+': ['四小姊妹', 30],
        '4': ['四大姊妹', 40], '4+': ['五小姊妹', 60], '5': ['五大姊妹', 80], '5+': ['五大姊妹', 80],
      };
      const hit = table[`${len}${ext ? '+' : ''}`];
      if (hit) it.add(hit[0], hit[1]);
    }
  }

  // 般高 / 相逢 / 同順 (chows with the same numbers)
  for (let n = 1; n <= 7; n++) {
    const cs = chows.filter(c => numOf(c.tile) === n);
    if (cs.length < 2) continue;
    const plain = new Items();
    const bySuit = [0, 1, 2].map(s => cs.filter(c => suitOf(c.tile) === s));
    for (const group of bySuit) {
      if (group.length >= 2) { const [nm, f] = tiered(group.length - 1, [['二般高', 5], ['三般高', 20], ['四般高', 40]]); plain.add(nm, f); }
    }
    const suitsUsed = bySuit.filter(g => g.length > 0);
    // Each sequence counts in every combination it forms: 789萬 789萬 789索 is 兩相逢 ×2.
    const combos = suitsUsed.reduce((a, g) => a * g.length, 1);
    if (suitsUsed.length === 3) {
      const hiddenAll = suitsUsed.every(g => g.some(c => !c.exposed));
      plain.add(hiddenAll ? '三相逢（暗）' : '三相逢（明）', hiddenAll ? 20 : 10, combos);
    } else if (suitsUsed.length === 2) plain.add('兩相逢', 3, combos);
    const same = new Items();
    if (cs.length >= 5) same.add('五同順', 40); else if (cs.length === 4) same.add('四同順', 20);
    it.merge(same.list.length && totalOf(same.list) > totalOf(plain.list) ? same : plain);
  }

  // 老少
  // 老少上 counts every 123/789 pairing: 123萬 789萬 789萬 is 老少上 ×2.
  let oldYoungPung = 0, oldYoungChow = 0, oldYoungChowPairs = 0;
  for (let s = 0; s < 3; s++) {
    if (suitedPungs.some(p => p.tile === s * 9) && suitedPungs.some(p => p.tile === s * 9 + 8)) oldYoungPung++;
    const low = chows.filter(c => c.tile === s * 9).length, high = chows.filter(c => c.tile === s * 9 + 6).length;
    if (low && high) { oldYoungChow++; oldYoungChowPairs += low * high; }
  }
  if (oldYoungPung === 1) it.add('老少碰', 3); else if (oldYoungPung >= 2) it.add('雙老少碰', 10);
  if (oldYoungChow === 1) it.add('老少上', 3, oldYoungChowPairs); else if (oldYoungChow >= 2) it.add('雙老少上', 10);

  // 四歸: all four copies of a tile, not as a kong, spread over two or more groups
  for (let t = 0; t < TILE_COUNT; t++) {
    const using = groups.filter(g => groupTiles(g).includes(t));
    const copies = using.reduce((a, g) => a + groupTiles(g).filter(x => x === t).length, 0);
    if (copies !== 4 || using.some(g => g.kind === 'kong')) continue;
    const hiddenAll = using.every(g => !g.exposed);
    const k = using.length;
    const names: Record<number, [string, number, number]> = { 2: ['四歸二', 5, 10], 3: ['四歸三', 10, 20], 4: ['四歸四', 20, 40] };
    const hit = names[k];
    if (hit) it.add(`${hit[0]}（${hiddenAll ? '暗' : '明'}）`, hiddenAll ? hit[2] : hit[1]);
  }

  // 龍
  let dragon: [string, number] | null = null;
  for (let s = 0; s < 3; s++) {
    const pick = [0, 3, 6].map(o => chows.filter(c => c.tile === s * 9 + o));
    if (pick.every(p => p.length > 0)) {
      const hiddenAll = pick.every(p => p.some(c => !c.exposed));
      const cand: [string, number] = hiddenAll ? ['暗龍', 20] : ['明龍', 10];
      if (!dragon || cand[1] > dragon[1]) dragon = cand;
    }
  }
  if (dragon) it.add(dragon[0], dragon[1]);
  else {
    let flowerDragon: [string, number] | null = null;
    for (const [a, b, c] of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
      const pick = [chows.filter(x => x.tile === a * 9), chows.filter(x => x.tile === b * 9 + 3), chows.filter(x => x.tile === c * 9 + 6)];
      if (pick.every(p => p.length > 0)) {
        const hiddenAll = pick.every(p => p.some(x => !x.exposed));
        const cand: [string, number] = hiddenAll ? ['暗花龍', 10] : ['明花龍', 5];
        if (!flowerDragon || cand[1] > flowerDragon[1]) flowerDragon = cand;
      }
    }
    if (flowerDragon) it.add(flowerDragon[0], flowerDragon[1]);
  }
  return it;
}

function completeWith(counts: number[], needSets: number, noMelds: boolean): boolean {
  if (standardSplits(counts, needSets).length > 0) return true;
  return noMelds && (isLugu(counts) || isSixteenUnrelated(counts) || isThirteenOrphans(counts));
}

export function findWaits(concealedBeforeWin: Tile[], melds: Meld[]): Tile[] {
  const c = toCounts(concealedBeforeWin);
  const own = toCounts([...concealedBeforeWin, ...meldTiles(melds)]);
  const out: Tile[] = [];
  for (let t = 0; t < TILE_COUNT; t++) {
    if (own[t] >= 4) continue;
    c[t]++;
    if (completeWith(c, 5 - melds.length, melds.length === 0)) out.push(t);
    c[t]--;
  }
  return out;
}

function fail(error: string, waits: Tile[] = []): ScoreResult {
  return { ok: false, error, items: [], total: 0, waits, groups: [] };
}

export function scoreHand(h: HandInput): ScoreResult {
  const sit = h.situation ?? {};

  // Wins that ignore the hand.
  const instant = h.flowers.length === 8 ? ['八仙過海', 40] as const
    : sit.sevenRobsOne ? ['七搶一', 30] as const
    : sit.oneRobsSeven ? ['一搶七', 20] as const : null;
  if (instant) {
    const items = [{ name: instant[0], fan: instant[1], count: 1 }];
    return { ok: true, items, total: instant[1], waits: [], groups: [], special: instant[0] };
  }

  if (h.melds.length > 5) return fail('At most five melds');
  const tileCount = h.concealed.length + h.melds.length * 3;
  if (tileCount !== 17) return fail(`A winning hand has 17 tiles (a kong counts as 3); this one has ${tileCount}`);
  const all = [...h.concealed, ...meldTiles(h.melds)];
  const own = toCounts(all);
  const over = own.findIndex(n => n > 4);
  if (over >= 0) return fail('More than four copies of one tile');
  const winIdx = h.concealed.indexOf(h.winTile);
  if (winIdx < 0) return fail('The winning tile must be in the concealed hand');

  const before = h.concealed.slice();
  before.splice(winIdx, 1);
  const waits = findWaits(before, h.melds);
  const counts = toCounts(h.concealed);
  const meldGroups = h.melds.map(meldGroup);
  const noMelds = h.melds.length === 0;

  let best: ScoreItem[] | null = null;
  let bestGroups: Group[] = [];
  let bestSpecial: string | undefined;
  const consider = (items: Items, groups: Group[] = [], special?: string) => {
    const list = resolve(items, h.flowers.length);
    if (!best || totalOf(list) > totalOf(best)) { best = list; bestGroups = groups; bestSpecial = special; }
  };

  // Standard hands: every split, and every group the winning tile could have completed.
  for (const split of standardSplits(counts, 5 - h.melds.length)) {
    const concealedGroups: Group[] = [
      ...split.sets.map(s => ({ kind: s.kind, tile: s.tile, declared: false, concealedKong: false, hasWin: false, exposed: false })),
      { kind: 'pair', tile: split.pair, declared: false, concealedKong: false, hasWin: false, exposed: false },
    ];
    const tried = new Set<string>();
    concealedGroups.forEach((g, i) => {
      if (!groupTiles(g).includes(h.winTile)) return;
      const key = `${g.kind}:${g.tile}`;
      if (tried.has(key)) return;
      tried.add(key);
      const gs = concealedGroups.map((x, j) => (j === i ? { ...x, hasWin: true, exposed: x.kind === 'pung' && !h.selfDrawn } : x));
      const pair = gs[gs.length - 1];
      const sets = [...meldGroups, ...gs.slice(0, -1)];
      consider(handItems(h, all, waits, false).merge(setItems(h, sets, pair, all, waits)), [...sets, pair]);
    });
  }

  // Special hands (concealed only).
  if (noMelds && isLugu(counts)) {
    const it = handItems(h, all, waits, true);
    it.add('嚦咕嚦咕', 40);
    if (counts[h.winTile] === 3) it.add('八飛嚦咕', 10);
    consider(it, [], '嚦咕嚦咕');
  }
  if (noMelds && isSixteenUnrelated(counts)) {
    const it = handItems(h, all, waits, true);
    it.add('十六不搭', 40);
    const sets = suitNumbers(counts).map(n => n.join(''));
    if (sets[0] === sets[1] && sets[1] === sets[2]) it.add('不搭三相逢', 20);
    else if ([...sets].sort().join(',') === '147,258,369') it.add('三不搭', 20);
    consider(it, [], '十六不搭');
  }
  if (noMelds && isThirteenOrphans(counts)) {
    const it = handItems(h, all, waits, true);
    it.add('十三么', 80);
    consider(it, [], '十三么');
  }

  if (!best) return fail('Not a winning hand', waits);
  const items = best as ScoreItem[];
  return { ok: true, items, total: totalOf(items), waits, groups: bestGroups, special: bestSpecial };
}
