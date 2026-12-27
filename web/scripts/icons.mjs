// Draws the app icons (a spade 2 and a heart 2 on green felt) as PNG files, so the
// repo needs no image binaries. Plain node, no dependencies. Runs before each build.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { crc32, deflateSync } from "node:zlib";

const FELT = [0x2a, 0x7a, 0x5c];
const FELT_DEEP = [0x1d, 0x5c, 0x45];
const W = 0.35; // card width, in icon widths
const H = 0.49;

const heart = (x, y, s) =>
  Array.from({ length: 72 }, (_, k) => {
    const a = (Math.PI * k) / 36;
    const up = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
    return [x + (s * 16 * Math.sin(a) ** 3) / 34, y - (s * up) / 34];
  });
const spade = (x, y, s) => heart(x, 0, s).map(([px, py]) => [px, y - py - s * 0.08]);
const stem = (x, y, s) => [
  [x, y],
  [x - s * 0.2, y + s * 0.52],
  [x + s * 0.2, y + s * 0.52],
];
const two = (x, y, s) =>
  [
    [0, 0.3], [0.08, 0.1], [0.3, 0], [0.52, 0.08], [0.62, 0.28], [0.55, 0.5], [0.28, 0.8],
    [0.64, 0.8], [0.64, 1], [0, 1], [0, 0.82], [0.36, 0.42], [0.41, 0.28], [0.3, 0.19], [0.2, 0.32],
  ].map(([px, py]) => [x + px * s, y + py * s]);

// Card coordinates start at the middle of the card.
const cards = [
  {
    x: 0.39, y: 0.49, turn: -14, face: [0xff, 0xfd, 0xf6], ink: [0x1c, 0x21, 0x27],
    marks: [two(-0.14, -0.21, 0.12), spade(-0.1, -0.03, 0.09), stem(-0.1, -0.03, 0.09), spade(0.05, 0.1, 0.2), stem(0.05, 0.1, 0.2)],
  },
  {
    x: 0.61, y: 0.53, turn: 10, face: [0xff, 0xef, 0xc2], ink: [0xc4, 0x23, 0x2c],
    marks: [two(-0.14, -0.21, 0.12), heart(-0.1, -0.03, 0.09), heart(0.05, 0.1, 0.2)],
  },
];

function inside(poly, x, y) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
  }
  return hit;
}

function onCard(x, y, grow) {
  const r = 0.045;
  const dx = Math.max(Math.abs(x) - W / 2 - grow + r, 0);
  const dy = Math.max(Math.abs(y) - H / 2 - grow + r, 0);
  return dx * dx + dy * dy < r * r;
}

function colorAt(x, y) {
  const t = Math.min(1, Math.hypot(x - 0.5, y - 0.45) / 0.75);
  let color = FELT.map((c, i) => c + (FELT_DEEP[i] - c) * t);
  for (const card of cards) {
    const a = (card.turn * Math.PI) / 180;
    const dx = x - card.x;
    const dy = y - card.y;
    const cx = dx * Math.cos(a) + dy * Math.sin(a);
    const cy = dy * Math.cos(a) - dx * Math.sin(a);
    if (onCard(cx, cy, 0)) {
      color = card.marks.some((m) => inside(m, cx, cy)) ? card.ink : card.face;
    } else if (onCard(cx, cy, 0.008)) {
      color = color.map((c) => c * 0.72);
    }
  }
  return color;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

function png(size) {
  const grid = 3;
  const rows = Buffer.alloc((size * 3 + 1) * size);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const sum = [0, 0, 0];
      for (let k = 0; k < grid * grid; k++) {
        const c = colorAt(
          (px + ((k % grid) + 0.5) / grid) / size,
          (py + (Math.floor(k / grid) + 0.5) / grid) / size,
        );
        for (let i = 0; i < 3; i++) sum[i] += c[i];
      }
      const at = py * (size * 3 + 1) + 1 + px * 3;
      for (let i = 0; i < 3; i++) rows[at + i] = Math.round(sum[i] / (grid * grid));
    }
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", head),
    chunk("IDAT", deflateSync(rows, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

for (const size of [192, 512]) {
  writeFileSync(fileURLToPath(new URL(`../public/icon-${size}.png`, import.meta.url)), png(size));
}
console.log("Icons drawn");
