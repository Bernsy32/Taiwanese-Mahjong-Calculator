import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import type { Situation } from './scoring/score';
import type { Group } from './scoring/decompose';
import { groupTiles } from './scoring/decompose';
import { type OpenGroup, scoreTiles } from './scoring/fromTiles';
import { FAN_TABLE, fanHelp } from './scoring/fanHelp';
import { type Dealer, dealerFan, settle } from './scoring/payment';
import { loadApiKey, saveApiKey, setupLink, takeKeyFromLink } from './vision/apiKey';
import type { Recognized } from './vision/recognize';
import { cropTile, forgetFlowerRefs, loadFlowerRefs, matchFlowers, saveFlowerRefs, teachingOrder } from './vision/flowers';
import { FLOWER_BASE } from './vision/layout';
import { TileFace } from './TileFace';
import { type Tile, FLOWER_CHARS, FLOWER_ICONS, WIND_NAMES, flowerName, flowerNumber, isHonour, suitOf, tileName } from './scoring/tiles';


const ROWS: Tile[][] = [0, 1, 2].map(s => Array.from({ length: 9 }, (_, i) => s * 9 + i)).concat([[27, 28, 29, 30, 31, 32, 33]]);
const MAX_TILES = 22; // 17 + five kongs

const SITUATION_FLAGS: { key: keyof Situation; label: string }[] = [
  { key: 'heavenly', label: '天胡' }, { key: 'earthly', label: '地胡' }, { key: 'human', label: '人胡' },
  { key: 'within7', label: '七隻內' }, { key: 'within10', label: '十隻內' },
  { key: 'riverBottom', label: '河底撈魚' }, { key: 'seaBottom', label: '海底撈魚' },
  { key: 'kongFlowerDraw', label: '槓上花上摸' }, { key: 'flowerKongDraw', label: '花上槓上摸' },
  { key: 'doubleWin', label: '一炮雙響' }, { key: 'tripleWin', label: '一炮三響' },
  { key: 'oneRobsSeven', label: '一搶七' }, { key: 'sevenRobsOne', label: '七搶一' },
];
const SITUATION_COUNTS: { key: 'kongDraw' | 'robKong' | 'flowerDraw'; label: string; unit: string }[] = [
  { key: 'kongDraw', label: '槓上摸', unit: '槓' },
  { key: 'robKong', label: '搶槓', unit: '槓' },
  { key: 'flowerDraw', label: '花上摸', unit: '花' },
];

const suitClass = (t: Tile) => (isHonour(t) ? 'honour' : ['wan', 'tong', 'suo'][suitOf(t)]);

function TileButton({ t, onClick, extra = '', disabled }: { t: Tile; onClick?: () => void; extra?: string; disabled?: boolean }) {
  const drawn = !isHonour(t) && suitOf(t) > 0;
  return (
    <button type="button" className={`tile ${suitClass(t)} ${drawn ? 'drawn' : ''} ${extra}`} onClick={onClick} disabled={disabled}
      aria-label={tileName(t)}>
      {drawn ? <TileFace t={t} /> : tileName(t)}
    </button>
  );
}

/** Android's photo picker has no camera option, so Android gets our own Take Photo / Photo Library menu; iPhone's picker already offers both. */
const isAndroid = () => /Android/i.test(navigator.userAgent);
const isOpen = (g: Group) => g.declared && !g.concealedKong;
export default function App() {
  const [tiles, setTiles] = useState<Tile[]>([]);
  /** Position of the winning tile in `tiles` (entry order); null = the last tile entered. */
  const [winIdx, setWinIdx] = useState<number | null>(null);
  const [open, setOpen] = useState<OpenGroup[]>([]);
  const [helpFor, setHelpFor] = useState<string | null>(null);
  const [showList, setShowList] = useState(false);
  const [showTeachHelp, setShowTeachHelp] = useState(false);
  /** The optional Claude key settings stay tucked away behind the "API key" link. */
  const [showApi, setShowApi] = useState(false);
  const [fanQuery, setFanQuery] = useState('');
  /** Which photo button's menu is open: reading a hand, or teaching the flower tiles. */
  const [photoMenu, setPhotoMenu] = useState<null | 'read' | 'teach'>(null);
  const photoMode = useRef<'read' | 'teach'>('read');
  const [flowersTaught, setFlowersTaught] = useState(() => Object.keys(loadFlowerRefs()).length === 8);
  const cameraInput = useRef<HTMLInputElement>(null);
  const libraryInput = useRef<HTMLInputElement>(null);
  // Tapping anywhere outside the photo menu closes it.
  useEffect(() => {
    if (!photoMenu) return;
    const close = (e: PointerEvent) => { if (!(e.target as Element).closest?.('.photo-pick')) setPhotoMenu(null); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [photoMenu]);
  // Tapping anywhere outside an open explanation bubble closes it.
  useEffect(() => {
    if (!helpFor) return;
    const close = (e: PointerEvent) => { if (!(e.target as Element).closest?.('.help-wrap')) setHelpFor(null); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [helpFor]);
  const [flowers, setFlowers] = useState<number[]>([]);
  const [seatWind, setSeatWind] = useState(0);
  const [roundWind, setRoundWind] = useState(0);
  const [selfDrawn, setSelfDrawn] = useState(false);
  const [dealer, setDealer] = useState<Dealer>('other');
  const [streak, setStreak] = useState(0);
  // 莊 / 拉莊 counts in the total when I'm the dealer or the dealer discarded; when someone else is dealer and I 自摸 it only adds to the dealer's payment.
  const dealerInvolved = dealer === 'me' || (!selfDrawn && dealer === 'discarder');
  const [editKey, setEditKey] = useState(false);
  const [situation, setSituation] = useState<Situation>({});
  const [seen, setSeen] = useState<Record<number, number>>({});
  const [base, setBase] = useState(10);
  const [perFan, setPerFan] = useState(1);
  const [keyFromLink] = useState(takeKeyFromLink);
  const [apiKey, setApiKey] = useState(() => keyFromLink || loadApiKey());
  const [share, setShare] = useState<{ link: string; qr: string } | null>(null);
  async function showSetupLink() {
    if (share) { setShare(null); return; }
    const link = setupLink(apiKey);
    const QR = await import('qrcode');
    setShare({ link, qr: await QR.toDataURL(link, { margin: 1, width: 220 }) });
  }
  const [photo, setPhoto] = useState<File | null>(null);
  const [vision, setVision] = useState<{ busy: boolean; message: string; error?: boolean }>({ busy: false, message: '' });

  const count = (t: Tile) => tiles.filter(x => x === t).length;
  const winIndex = winIdx ?? (tiles.length ? tiles.length - 1 : null);
  const winTile: Tile | null = winIndex === null ? null : tiles[winIndex];

  function addTile(t: Tile) {
    if (count(t) >= 4 || tiles.length >= MAX_TILES) return;
    setTiles(ts => [...ts, t]);
  }
  function removeAt(i: number) {
    setTiles(ts => ts.filter((_, j) => j !== i));
    setWinIdx(w => (w === null || w < i ? w : w === i ? null : w - 1));
  }
  function deleteLast() {
    if (tiles.length) removeAt(tiles.length - 1);
  }
  function startOver() {
    setTiles([]); setWinIdx(null); setOpen([]); setFlowers([]);
    setSeen({}); setSituation({}); setSelfDrawn(false); setVision({ busy: false, message: '' });
  }

  function pickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (f) void (photoMode.current === 'teach' ? teachFlowers(f) : recognize(f));
  }

  /** Learn this phone's own flower tiles from one photo of all 8 in a row (春夏秋冬 then 梅蘭竹菊). */
  async function teachFlowers(photo: File) {
    setVision({ busy: true, message: 'Learning your flowers…' });
    try {
      const { detectTiles } = await import('./vision/detect');
      const { boxes, image } = await detectTiles(photo);
      const order = teachingOrder(boxes);
      if (!order) {
        setVision({ busy: false, error: true, message: `Found ${boxes.length} tiles; the photo needs exactly your 8 flower tiles in one row, 春夏秋冬 then 梅蘭竹菊. Try again.` });
        return;
      }
      saveFlowerRefs(Object.fromEntries(order.map((b, i) => [i + 1, cropTile(image, b)])));
      setFlowersTaught(true);
      setVision({ busy: false, message: 'Flowers learned ✓ Photos read on this phone now use your own flower tiles.' });
    } catch (e) {
      setVision({ busy: false, error: true, message: `Could not read the photo: ${e instanceof Error ? e.message : String(e)}` });
    }
  }

  /** Put a read hand into the calculator. */
  function applyRead(r: Recognized) {
    const meldTiles = r.melds.flatMap(m => groupTiles({ kind: m.kind === 'chow' ? 'chow' : m.kind === 'pung' ? 'pung' : 'kong', tile: m.tile, declared: true, concealedKong: false, hasWin: false, exposed: true }));
    setTiles([...meldTiles, ...r.concealed]);
    // The winning tile the photo shows (its last copy in the 暗 row); otherwise the last tile.
    const w = r.winning === null ? -1 : r.concealed.lastIndexOf(r.winning);
    setWinIdx(w >= 0 ? meldTiles.length + w : null);
    setOpen(r.melds.filter(m => m.kind !== 'ankong').map(m => ({ kind: m.kind === 'minkong' ? 'kong' : m.kind as 'chow' | 'pung', tile: m.tile })));
    setFlowers(r.flowers); setSeen({});
  }

  /** Read on the phone first; ask Claude only when the quick read isn't sure (and a key is saved), or when asked to. */
  async function recognize(photo: File, useClaude = false) {
    setPhoto(photo);
    setVision({ busy: true, message: 'Reading tiles…' });
    if (!useClaude) {
      try {
        const [{ detectTiles }, { layoutHand }] = await Promise.all([import('./vision/detect'), import('./vision/layout')]);
        const { boxes, image } = await detectTiles(photo);
        const refs = loadFlowerRefs();
        const crops = new Map(boxes.filter(b => b.cls >= FLOWER_BASE).map(b => [b, cropTile(image, b)] as const));
        const l = layoutHand(Object.keys(refs).length ? matchFlowers(boxes, crops, refs) : boxes);
        if (l.confident || !apiKey) {
          applyRead(l);
          setVision({ busy: false, message: l.confident ? '' : 'Quick read wasn’t sure of everything: check the tiles, the 明 sets and the winning tile.' });
          return;
        }
      } catch (e) {
        if (!apiKey) { setVision({ busy: false, error: true, message: `Could not read the photo: ${e instanceof Error ? e.message : String(e)}` }); return; }
      }
    }
    if (!apiKey) { setShowApi(true); setEditKey(true); setVision({ busy: false, error: true, message: 'Enter your Anthropic API key below, then tap Ask Claude.' }); return; }
    try {
      const { imageToBase64, recognizeHand } = await import('./vision/recognize');
      applyRead(await recognizeHand(apiKey, await imageToBase64(photo)));
      setVision({ busy: false, message: '' });
    } catch (e) {
      const status = (e as { status?: number }).status;
      const text = e instanceof Error ? e.message : String(e);
      const message = status === 401 || status === 403
        ? 'This API key no longer works (it was deleted, expired or mistyped). Tap Change key and paste a current key.'
        : /credit balance/i.test(text)
          ? 'Your Anthropic account is out of API credit. Add credit or wait for next month’s Max plan credits.'
          : `Could not read the photo: ${text}`;
      setVision({ busy: false, error: true, message });
    }
  }

  /** A photo button: iPhone's own picker already offers camera or library; Android gets our menu. */
  function openPhoto(mode: 'read' | 'teach') {
    if (isAndroid()) { setPhotoMenu(m => (m === mode ? null : mode)); return; }
    photoMode.current = mode;
    libraryInput.current?.click();
  }

  /** The Take Photo / Photo Library menu; `mode` says what the chosen photo is for. */
  function photoChoices(mode: 'read' | 'teach') {
    const choose = (input: React.RefObject<HTMLInputElement | null>) => { photoMode.current = mode; setPhotoMenu(null); input.current?.click(); };
    return (
      <span className="photo-menu" role="menu">
        <button type="button" role="menuitem" onClick={() => choose(cameraInput)}>📷 Take Photo</button>
        <button type="button" role="menuitem" onClick={() => choose(libraryInput)}>🖼️ Photo Library</button>
      </span>
    );
  }

  const result = useMemo(() => {
    if (tiles.length < 17 || winTile === null) return null;
    return scoreTiles({ tiles, winTile, open, selfDrawn, seatWind, roundWind, flowers, seen, situation });
  }, [tiles, winTile, open, selfDrawn, seatWind, roundWind, flowers, seen, situation]);
  // Forget 明 marks that no longer fit after the tiles were edited.
  const openUsed = result?.ok ? result.openUsed : undefined;
  useEffect(() => {
    if (openUsed && openUsed.length !== open.length) setOpen(openUsed);
  }, [openUsed, open.length]);

  function toggleGroup(g: Group) {
    const kind = g.kind as OpenGroup['kind'];
    if (isOpen(g)) {
      setOpen(o => { const i = o.findIndex(x => x.kind === kind && x.tile === g.tile); return o.filter((_, j) => j !== i); });
    } else {
      setOpen(o => [...o, { kind, tile: g.tile }]);
    }
  }

  const kongs = Math.max(0, tiles.length - 17);

  // Suits stay in the order they were first entered; within a suit, tiles run 1–9. Honours keep their entry order.
  const suitKey = (t: number) => (t < 27 ? Math.floor(t / 9) : 3);
  const suitRank = new Map<number, number>();
  tiles.forEach(t => { if (!suitRank.has(suitKey(t))) suitRank.set(suitKey(t), suitRank.size); });
  const handOrder = tiles.map((_, i) => i)
    .sort((x, y) => suitRank.get(suitKey(tiles[x]))! - suitRank.get(suitKey(tiles[y]))!
      || (suitKey(tiles[x]) < 3 ? tiles[x] - tiles[y] : 0) || x - y);

  return (
    <main>
      <div className="title-row">
        <h1>Taiwanese Mahjong Calculator</h1>
        <button type="button" className="list-btn" onClick={() => setShowList(true)}>番數表</button>
      </div>
      {showTeachHelp && (
        <div className="overlay" onClick={() => setShowTeachHelp(false)}>
          <div className="sheet" role="dialog" aria-label="How to teach your flowers" onClick={e => e.stopPropagation()}>
            <div className="sheet-head">
              <h2>🌸 Teach my flowers</h2>
              <button type="button" className="close" aria-label="Close" onClick={() => setShowTeachHelp(false)}>✕</button>
            </div>
            <p>Flower tiles look different in every set. Teach this phone yours once, and photos will read your flowers correctly.</p>
            <ol>
              <li>Lay your 8 flower tiles face up in one row, in this order: 春 夏 秋 冬 (red numbers 1–4), then 梅 蘭 菊 竹 (blue numbers 1–4).</li>
              <li>Leave a small gap around them and keep other tiles out of the picture.</li>
              <li>Tap 🌸 Teach my flowers and take the photo from above, in good light.</li>
              <li>Done. Do it once per phone, and again if you change tile sets.</li>
            </ol>
            <p className="muted">Note: the first photo takes a little longer while the tile reader loads onto the phone. After that, photos read almost instantly.</p>
          </div>
        </div>
      )}
      {showList && (
        <div className="overlay" onClick={() => setShowList(false)}>
          <div className="sheet" role="dialog" aria-label="番數表" onClick={e => e.stopPropagation()}>
            <div className="sheet-head">
              <h2>番數表</h2>
              <button type="button" className="close" aria-label="Close" onClick={() => setShowList(false)}>✕</button>
            </div>
            <input type="search" className="fan-search" placeholder="Search..." aria-label="Search"
              value={fanQuery} onChange={e => setFanQuery(e.target.value)} />
            {(() => {
              const q = fanQuery.trim();
              const cats = FAN_TABLE
                .map(c => ({ ...c, items: q ? c.items.filter(([n]) => n.includes(q) || (fanHelp(n) ?? '').includes(q) || c.cat.includes(q)) : c.items }))
                .filter(c => c.items.length > 0);
              if (cats.length === 0) return <p className="muted">找不到「{q}」</p>;
              return cats.map(c => (
              <div key={c.cat} className="fan-cat">
                <h3>{c.cat}</h3>
                <table>
                  <tbody>
                    {c.items.map(([name, fan]) => (
                      <tr key={name}>
                        <td><div>{name}</div>{fanHelp(name) && <div className="fan-note">{fanHelp(name)}</div>}</td>
                        <td className="num">{fan}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              ));
            })()}
          </div>
        </div>
      )}

      <section>
        <div className="row">
          <label>Round wind (圈) <select value={roundWind} onChange={e => setRoundWind(Number(e.target.value))}>
            {WIND_NAMES.map((w, i) => <option key={w} value={i}>{w}</option>)}</select></label>
          <label>Seat (位) <select value={seatWind} onChange={e => setSeatWind(Number(e.target.value))}>
            {WIND_NAMES.map((w, i) => <option key={w} value={i}>{w}</option>)}</select></label>
          <label><input type="checkbox" checked={selfDrawn} onChange={e => setSelfDrawn(e.target.checked)} /> 自摸</label>
          <button type="button" className={`toggle ${dealer === 'me' ? 'on' : ''}`} aria-pressed={dealer === 'me'}
            onClick={() => setDealer(d => (d === 'me' ? 'other' : 'me'))}>莊</button>
          {dealer !== 'me' && !selfDrawn && (
            <label><input type="checkbox" checked={dealer === 'discarder'} onChange={e => setDealer(e.target.checked ? 'discarder' : 'other')} /> 出沖者是莊</label>
          )}
          <label>拉莊 <select value={streak} onChange={e => setStreak(Number(e.target.value))}>
            {Array.from({ length: 11 }, (_, n) => <option key={n} value={n}>{n === 0 ? '—' : `連${n}`}</option>)}</select></label>
        </div>
      </section>

      <details className="photo" onToggle={e => { if ((e.currentTarget as HTMLDetailsElement).open) void import('./vision/detect').then(m => m.preloadDetector()); }}>
        <summary>From a photo</summary>
        <div className="row">
          {/* One button with our own menu, so phones whose picker has no camera option (Android) still get one. */}
          <span className="photo-pick">
            <button type="button" className="primary" disabled={vision.busy} aria-expanded={photoMenu === 'read'} onClick={() => openPhoto('read')}>
              {vision.busy ? 'Reading…' : '📷 Upload Photo'}
            </button>
            {photoMenu === 'read' && photoChoices('read')}
            <input ref={cameraInput} type="file" accept="image/*" capture="environment" hidden onChange={pickPhoto} />
            <input ref={libraryInput} type="file" accept="image/*" hidden onChange={pickPhoto} />
          </span>
        </div>
        <div className="row">
          <span className="photo-pick">
            <button type="button" className="primary" disabled={vision.busy} aria-expanded={photoMenu === 'teach'} onClick={() => openPhoto('teach')}>
              🌸 {flowersTaught ? 'Re-teach my flowers' : 'Teach my flowers'}
            </button>
            {photoMenu === 'teach' && photoChoices('teach')}
            <button type="button" className="help teach-help" aria-label="How to teach your flowers" onClick={() => setShowTeachHelp(true)}>?</button>
          </span>
          {flowersTaught && <span className="muted">Your flowers are learned on this phone.</span>}
          {flowersTaught && <button type="button" className="link" onClick={() => { forgetFlowerRefs(); setFlowersTaught(false); }}>Forget</button>}
        </div>
        <button type="button" className="link api-link" aria-expanded={showApi} onClick={() => setShowApi(v => !v)}>API key {showApi ? '▾' : '▸'}</button>
        {showApi && (<>
        {photo && !vision.busy && <div className="row"><button type="button" onClick={() => void recognize(photo, true)}>Ask Claude</button></div>}
        {apiKey && !editKey ? (
          <>
            <div className="row"><span className="muted">{keyFromLink ? 'API key saved on this phone from the setup link.' : 'API key saved in this browser.'}</span>
              <button type="button" className="link" onClick={() => setEditKey(true)}>Change key</button>
              <button type="button" className="link" onClick={() => void showSetupLink()}>{share ? 'Hide setup link' : 'Set up another phone'}</button></div>
            {share && (
              <div className="setup-link">
                <img src={share.qr} alt="QR code setup link" width={220} height={220} />
                <p className="muted">Scan with the other phone’s camera, or send it this link. Anyone with the link can use your key, so only share it with your own phones.</p>
                <button type="button" onClick={() => void navigator.clipboard?.writeText(share.link)}>Copy link</button>
              </div>
            )}
          </>
        ) : (
          <div className="row">
            <label>Anthropic API key (optional) <input type="password" value={apiKey} placeholder="sk-ant-…" autoComplete="off"
              onChange={e => { setApiKey(e.target.value.trim()); saveApiKey(e.target.value.trim()); }}
              onBlur={() => apiKey && setEditKey(false)} /></label>
            <span className="muted">Kept in this browser only.</span>
          </div>
        )}
        </>)}
      </details>
      {vision.message && <p className={vision.error ? 'error' : ''}>{vision.message}</p>}

      <section>
        <div className="palette">
          {ROWS.map((row, i) => (
            <div key={i} className="tiles">{row.map(t => <TileButton key={t} t={t} onClick={() => addTile(t)} disabled={count(t) >= 4} />)}</div>
          ))}
        </div>
        <div className="tiles flowers">
          {[1, 2, 3, 4, 5, 6, 7, 8].map(f => (
            <button type="button" key={f} className={`tile flower ${f <= 4 ? 'red' : 'blue'} ${flowers.includes(f) ? 'on' : ''}`}
              onClick={() => setFlowers(fs => (fs.includes(f) ? fs.filter(x => x !== f) : [...fs, f].sort()))}
              aria-label={flowerName(f)}>
              <span className="fnum">{flowerNumber(f)}</span>
              <span className="ficon">{FLOWER_ICONS[f - 1]}</span>
              <span className="fname">{FLOWER_CHARS[f - 1]}</span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2>
          Your hand <span className="muted">
            {tiles.length}/17{kongs ? ` + ${kongs} (kong${kongs > 1 ? 's' : ''})` : ''}
            {flowers.length ? ` · ${flowers.map(flowerName).join(' ')}` : ''}
          </span>
        </h2>

        <div className="tiles hand">
          {handOrder.map(i => [tiles[i], i] as const).map(([t, i]) => (
            <span key={i} className="hand-tile">
              <TileButton t={t} extra={i === winIndex ? 'win' : ''} onClick={() => setWinIdx(i)} />
              <button type="button" className="x" aria-label={`Remove ${tileName(t)}`} onClick={() => removeAt(i)}>×</button>
            </span>
          ))}
        </div>

        <div className="row">
          <button type="button" className="delete" disabled={tiles.length === 0} onClick={deleteLast}>⌫ Delete</button>
          <button type="button" className="clear" onClick={startOver}>Clear</button>
        </div>
        <p className="muted">
          {tiles.length < 17 ? `${17 - tiles.length} more to go. ` : ''}
          Tap a tile to make it the winning tile (gold outline; the last tile entered by default). Tap × to remove a tile.
        </p>
      </section>

      {result && (
        <>
          <section className="result">
            <h2>Fan (番)</h2>
            {!result.ok && <p className="error">{result.error}</p>}
            {result.ok && (
              <>
                {result.special && <p><strong>{result.special}</strong></p>}
                {result.groups.length > 0 && (
                  <>
                    <p className="muted">How the hand groups — tap 明 / 暗 to say whether a set was on the table:</p>
                    <div className="groups">
                      {result.groups.map((g, i) => (
                        <div key={i} className={`group ${isOpen(g) ? 'open' : ''}`}>
                          <div className="tiles">
                            {groupTiles(g).map((t, j) => (
                              <TileButton key={j} t={t} extra={g.hasWin && t === winTile && j === groupTiles(g).indexOf(t) ? 'win' : ''} />
                            ))}
                          </div>
                          {g.kind === 'pair' ? <span className="muted">眼</span>
                            : g.hasWin && g.kind !== 'kong' ? <span className="muted">胡</span>
                            : <button type="button" className="toggle" onClick={() => toggleGroup(g)}>{isOpen(g) ? '明' : '暗'}</button>}
                        </div>
                      ))}
                    </div>
                  </>
                )}
                <table>
                  <tbody>
                    {result.items.map(i => {
                      const help = fanHelp(i.name);
                      return (
                        <Fragment key={i.name}>
                          <tr>
                            <td>
                              {i.name}{i.count > 1 ? ` ×${i.count}` : ''}
                              {help && (
                                <span className="help-wrap">
                                  <button type="button" className="help" aria-label={`What is ${i.name}?`} aria-expanded={helpFor === i.name}
                                    onClick={() => setHelpFor(h => (h === i.name ? null : i.name))}>?</button>
                                  {helpFor === i.name && <span className="help-bubble" role="tooltip">{help}</span>}
                                </span>
                              )}
                            </td>
                            <td className="num">{i.fan * i.count}</td>
                          </tr>
                        </Fragment>
                      );
                    })}
                    {dealerInvolved && (() => {
                      const name = streak ? '拉莊' : '莊';
                      return (
                        <tr>
                          <td>
                            {streak ? `拉莊 連${streak}` : '莊'}
                            <span className="help-wrap">
                              <button type="button" className="help" aria-label={`What is ${name}?`} aria-expanded={helpFor === name}
                                onClick={() => setHelpFor(h => (h === name ? null : name))}>?</button>
                              {helpFor === name && <span className="help-bubble" role="tooltip">{fanHelp(name)}</span>}
                            </span>
                          </td>
                          <td className="num">{dealerFan(streak)}</td>
                        </tr>
                      );
                    })()}
                  </tbody>
                  <tfoot><tr><td>Total</td><td className="num">{result.total + (dealerInvolved ? dealerFan(streak) : 0)}</td></tr></tfoot>
                </table>
                <div className="row">
                  <label>Base (底) <input type="number" min={0} value={base} onChange={e => setBase(Number(e.target.value))} /></label>
                  <label>Per fan (番) <input type="number" min={0} value={perFan} onChange={e => setPerFan(Number(e.target.value))} /></label>
                </div>
                {(() => {
                  const pay = settle({ base, perFan }, result.total, selfDrawn, dealer, streak);
                  const label = { discarder: 'Discarder pays', dealer: 'Dealer (莊) pays', each: 'Each player pays' };
                  return (
                    <>
                      {selfDrawn && dealer !== 'me' && <p className="muted">{streak ? `拉莊 連${streak}` : '莊'}: +{dealerFan(streak)} 番 on the dealer's payment only</p>}
                      {pay.payers.map(p => (
                        <p key={p.who}>{p.who === 'each' && pay.payers.length > 1 ? 'Other two pay' : label[p.who]}: <strong>{p.amount}</strong>{p.count > 1 ? ` × ${p.count}` : ''}</p>
                      ))}
                      <p>Winner receives: <strong>{pay.total}</strong></p>
                    </>
                  );
                })()}
              </>
            )}
          </section>

          {result.waits.length > 0 && result.waits.length <= 2 && !selfDrawn && (
            <section>
              <h2>見光 <span className="muted">(copies of each waiting tile seen outside your hand, for 四絕/八絕)</span></h2>
              <div className="row">
                {result.waits.map(w => (
                  <label key={w}><TileButton t={w} /> <input type="number" min={0} max={4} value={seen[w] ?? 0}
                    onChange={e => setSeen(s => ({ ...s, [w]: Math.max(0, Number(e.target.value)) }))} /></label>
                ))}
              </div>
            </section>
          )}

          <section>
            <h2>Situation</h2>
            <div className="checks">
              {SITUATION_FLAGS.map(f => (
                <label key={f.key}><input type="checkbox" checked={!!situation[f.key]}
                  onChange={e => setSituation(s => ({ ...s, [f.key]: e.target.checked }))} /> {f.label}</label>
              ))}
              {SITUATION_COUNTS.map(c => (
                <label key={c.key}>{c.label} <select value={situation[c.key] ?? 0}
                  onChange={e => setSituation(s => ({ ...s, [c.key]: Number(e.target.value) }))}>
                  <option value={0}>—</option>
                  {[1, 2, 3, 4].map(n => <option key={n} value={n}>{n}{n === 4 ? '+' : ''}{c.unit}</option>)}
                </select></label>
              ))}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
