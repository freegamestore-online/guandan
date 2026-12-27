/**
 * Where everything on the table goes, worked out from the space available.
 * Pure numbers, so every screen size can be checked in a test.
 */

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface TableLayout {
  /** Hand cards. `strip` is how much of a covered card stays visible. */
  readonly cw: number;
  readonly ch: number;
  readonly strip: number;
  readonly columns: readonly { readonly x: number; readonly y: number }[];
  readonly hand: Box;
  readonly actions: Box;
  readonly felt: Box;
  /** Cards on the table. */
  readonly pw: number;
  readonly ph: number;
  readonly partner: Box;
  readonly left: Box;
  readonly right: Box;
  readonly me: Box;
  /** The partner's name sits beside their cards instead of above them. */
  readonly partnerInline: boolean;
  /** Little height: the level and wild card shrink to one line of text. */
  readonly tight: boolean;
}

export const ACTIONS_H = 54;
export const CHIP_H = 32;
export const MIN_STRIP = 14;
const PAD = 8;
const ROW_GAP = 6;

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export function tableLayout(w: number, h: number, stacks: readonly number[]): TableLayout {
  const wide = w >= 520;
  // The least the table needs for names and three or four plays.
  const minFelt = wide ? 100 : 3 * CHIP_H + 3 * 34 + 18;
  const budget = Math.max(80, h - ACTIONS_H - minFelt - 6);
  // Upright screens have height to spare, so cards there are larger.
  const upright = h > w;
  const widest = clamp(Math.min(w, h) * (upright ? 0.13 : 0.105), 42, upright ? 100 : 80);
  const n = Math.max(1, stacks.length);

  let best: { rows: number; per: number; cw: number; ch: number; strip: number; pitch: number } = {
    rows: 1,
    per: n,
    cw: 0,
    ch: 0,
    strip: MIN_STRIP,
    pitch: 0,
  };
  for (const rows of [1, 2]) {
    if (rows > n) break;
    const per = Math.ceil(n / rows);
    const pitch = Math.min((w - 2 * PAD) / per, widest + 4);
    let cw = Math.max(pitch - 3, 30);
    let ch = cw * 1.38;
    let covered = 0;
    for (let r = 0; r < rows; r++) {
      covered += Math.max(1, ...stacks.slice(r * per, (r + 1) * per)) - 1;
    }
    const room = budget - (rows - 1) * ROW_GAP;
    let strip = covered > 0 ? (room - rows * ch) / covered : ch * 0.42;
    if (strip < MIN_STRIP) {
      strip = MIN_STRIP;
      ch = (room - strip * covered) / rows;
      cw = Math.min(cw, ch / 1.05);
    }
    strip = Math.min(strip, ch * 0.42, upright ? 38 : 30);
    // Compare what a finger can hit, not the drawn size.
    if (ch > 0 && Math.min(cw, pitch) > Math.min(best.cw, best.pitch) + 1) {
      best = { rows, per, cw, ch, strip, pitch };
    }
  }

  const { rows, per, cw, ch, strip } = best;
  const heights = Array.from({ length: rows }, (_, r) => {
    const tallest = Math.max(1, ...stacks.slice(r * per, (r + 1) * per));
    return ch + (tallest - 1) * strip;
  });
  const handH = heights.reduce((a, b) => a + b, 0) + (rows - 1) * ROW_GAP;
  const handY = h - handH - 6;
  const columns = stacks.map((_, i) => {
    const row = Math.floor(i / per);
    const inRow = Math.min(per, n - row * per);
    // Columns spread to the full pitch, and overlap only when a card is wider than it.
    const span = (inRow - 1) * best.pitch + cw;
    const y = handY + heights.slice(0, row).reduce((a, b) => a + b + ROW_GAP, 0);
    return { x: (w - span) / 2 + (i - row * per) * best.pitch, y };
  });

  const feltH = handY - ACTIONS_H;
  const base = {
    cw,
    ch,
    strip,
    columns,
    hand: { x: 0, y: handY, w, h: h - handY },
    actions: { x: 0, y: feltH, w, h: ACTIONS_H },
    felt: { x: 0, y: 0, w, h: feltH },
  };

  if (wide) {
    const half = feltH / 2;
    const partnerInline = half < CHIP_H + 52;
    const ph = clamp(half - (partnerInline ? 0 : CHIP_H) - 12, 36, 150);
    const side = w * 0.32;
    const tight = feltH < 190;
    // With room to spare, the side players sit in from the edge and halfway down.
    const inset = tight ? PAD : Math.max(PAD, w * 0.05);
    const top = tight ? 24 : Math.max(46, (feltH - CHIP_H - ph) * 0.45);
    return {
      ...base,
      pw: ph / 1.4,
      ph,
      partnerInline,
      tight,
      partner: { x: side, y: 0, w: w - 2 * side, h: half },
      me: { x: side, y: half, w: w - 2 * side, h: half },
      left: { x: inset, y: top, w: side - inset - 4, h: feltH - top },
      right: { x: w - side + 4, y: top, w: side - inset - 4, h: feltH - top },
    };
  }
  // Three rows of cards, each under a name or the line that says what to do.
  const ph = clamp((feltH - 3 * CHIP_H - 18) / 3, 34, Math.max(92, Math.min(w * 0.3, 140)));
  const extra = Math.max(0, feltH - 3 * CHIP_H - 18 - 3 * ph) / 3;
  const rowH = CHIP_H + ph + 6 + extra;
  return {
    ...base,
    pw: ph / 1.4,
    ph,
    partnerInline: false,
    tight: false,
    // The wild card and the levels sit either side of the partner.
    partner: { x: 66, y: 0, w: w - 132, h: rowH },
    left: { x: PAD, y: rowH, w: w / 2 - PAD - 4, h: rowH },
    right: { x: w / 2 + 4, y: rowH, w: w / 2 - PAD - 4, h: rowH },
    me: { x: PAD, y: 2 * rowH, w: w - 2 * PAD, h: feltH - 2 * rowH },
  };
}

/** Distance between neighbouring cards of a play laid out in a row. */
export const fanStep = (count: number, pw: number, room: number): number =>
  count < 2 ? 0 : Math.min(pw * 0.56, (room - pw) / (count - 1));

/** The hand card under a point, as column and position in the column. */
export function cardAt(
  l: TableLayout,
  stacks: readonly number[],
  x: number,
  y: number,
): { column: number; index: number } | null {
  for (let c = stacks.length - 1; c >= 0; c--) {
    const at = l.columns[c];
    const size = stacks[c] ?? 0;
    if (!at || size === 0) continue;
    const bottom = at.y + (size - 1) * l.strip + l.ch;
    if (x < at.x || x > at.x + l.cw || y < at.y || y > bottom) continue;
    return { column: c, index: Math.min(size - 1, Math.floor((y - at.y) / l.strip)) };
  }
  return null;
}
