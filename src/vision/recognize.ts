import Anthropic from '@anthropic-ai/sdk';
import type { Meld } from '../scoring/score';
import type { Tile } from '../scoring/tiles';

/** Tile codes the model answers with: 1m–9m 萬, 1p–9p 筒, 1s–9s 索, E S W N, C 中, F 發, P 白. */
const CODES = [
  ...['m', 'p', 's'].flatMap(s => [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `${n}${s}`)),
  'E', 'S', 'W', 'N', 'C', 'F', 'P',
];
const codeToTile = (c: string): Tile => CODES.indexOf(c);

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['melds', 'concealed', 'winning', 'flowers', 'notes'],
  properties: {
    melds: {
      type: 'array',
      description: 'Sets laid face-up on the table (上/碰/明槓) and 暗槓 (four tiles, outer two or all face-down).',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['kind', 'tiles'],
        properties: {
          kind: { type: 'string', enum: ['chow', 'pung', 'minkong', 'ankong'] },
          tiles: { type: 'array', items: { type: 'string', enum: CODES } },
        },
      },
    },
    concealed: { type: 'array', description: 'Tiles standing in the hand.', items: { type: 'string', enum: CODES } },
    winning: {
      type: 'string',
      description: 'The winning tile (胡牌): the 暗-row tile set apart, turned or pushed out from the rest. Also listed in concealed. Empty if unclear.',
      enum: [...CODES, ''],
    },
    flowers: {
      type: 'array',
      description: 'Flower tiles: 1–4 with a red number, 5–8 with a blue number (blue 1 = 5 ... blue 4 = 8).',
      items: { type: 'integer', enum: [1, 2, 3, 4, 5, 6, 7, 8] },
    },
    notes: { type: 'string', description: 'Tiles you were unsure of, or empty.' },
  },
} as const;

const PROMPT = `This photo shows one player's Taiwanese mahjong hand (16-tile game; a winning hand has 17 tiles, kongs counted as 3, flowers not counted).
List every tile you can see.
- Codes: 1m–9m = 萬 (characters), 1p–9p = 筒 (dots/circles), 1s–9s = 索 (bamboo; 1s is usually a bird), E S W N = 東南西北, C = 中 (red), F = 發 (green), P = 白 (blank or framed white).
- Two rows: if the tiles are laid out in two rows, one row is the 明 sets (melds) and the other is the 暗 hand (concealed). Work out which is which; it can be either the front or the back row. The row with the winning tile (胡牌) is always the 暗 row. Clues for the 明 row: tiles split into separate groups of 3 (or 4 for a kong) with gaps, a tile turned sideways, every group a valid chow/pung/kong, tiles lying flat. Clues for the 暗 row: one continuous line, tiles standing, and its count is 2 more than a multiple of 3 (2, 5, 8, 11, 14 or 17).
- One row: treat it all as concealed, unless some groups are clearly set apart from the rest.
- Melds: chow = three in sequence, pung = three identical, minkong = four identical face-up, ankong = four identical with face-down tiles. List each set separately, in order from left to right.
- Concealed: the 暗 hand tiles, in order from left to right, including the winning tile.
- Winning: the winning tile (胡牌), usually set apart, turned, or pushed out from the 暗 row. Leave it empty if you cannot tell.
- Flowers: give the flower number; red-numbered 1–4 are 1–4, blue-numbered 1–4 are 5–8.
Do not guess tiles you cannot see; mention doubts in notes.`;

export interface Recognized {
  melds: Meld[];
  concealed: Tile[];
  /** The winning tile, if the photo shows which one it is. */
  winning: Tile | null;
  flowers: number[];
  notes: string;
}

/** Downscale to at most 1568px on the long side and re-encode as JPEG (base64, no data: prefix). */
export async function imageToBase64(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1568 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
}

/** Turn the model's answer into engine input, dropping anything malformed. */
export function toRecognized(raw: unknown): Recognized {
  const r = raw as { melds?: { kind: Meld['kind']; tiles: string[] }[]; concealed?: string[]; winning?: string; flowers?: number[]; notes?: string };
  const melds: Meld[] = [];
  for (const m of r.melds ?? []) {
    const tiles = m.tiles.map(codeToTile).filter(t => t >= 0).sort((a, b) => a - b);
    if (tiles.length === 0) continue;
    melds.push({ kind: m.kind, tile: tiles[0] });
  }
  return {
    melds,
    concealed: (r.concealed ?? []).map(codeToTile).filter(t => t >= 0),
    winning: r.winning && codeToTile(r.winning) >= 0 ? codeToTile(r.winning) : null,
    flowers: [...new Set((r.flowers ?? []).filter(f => f >= 1 && f <= 8))].sort(),
    notes: r.notes ?? '',
  };
}

export async function recognizeHand(apiKey: string, imageBase64: string): Promise<Recognized> {
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  const response = await client.beta.messages.create({
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
    messages: [{
      role: 'user',
      content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: imageBase64 } },
        { type: 'text', text: PROMPT },
      ],
    }],
  });
  if (response.stop_reason === 'refusal') throw new Error('The model declined to read this photo.');
  if (response.stop_reason === 'max_tokens') throw new Error('The answer was cut off; try again.');
  const text = response.content.flatMap(b => (b.type === 'text' ? [b.text] : [])).join('');
  return toRecognized(JSON.parse(text));
}
