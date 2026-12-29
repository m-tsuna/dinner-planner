// 絵の共通の道具：ペンで描いた線と、水彩のような色の面（オリジナルの手描き風）
//
// 絵は「ペンが通る点」を1つずつ手で置いて描く。点は "x,y x,y …" と書き、「;」でペンを紙から離す。
// 同じ点を2回書くと、そこが角になる。線の太さと揺れは、ここで少しだけ不ぞろいにする。
// 揺れは点の位置から決まるので、何度描いても同じ絵になる。

import type { ReactNode } from "react";

export const INK = "#4a3428";

type Pt = [number, number];

const parse = (s: string): Pt[] =>
  s.trim().split(/\s+/).map((p) => p.split(",").map(Number) as Pt);

/** 点の間をなめらかにつなぐ */
function smooth(pts: Pt[], closed: boolean): Pt[] {
  const n = pts.length;
  const at = (i: number) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const out: Pt[] = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const steps = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 1.6));
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const f = (j: 0 | 1) =>
        0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
      out.push([f(0), f(1)]);
    }
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}

const num = (v: number) => String(Math.round(v * 100) / 100);

/** 点の並びを、角ばらない曲線で囲んだ形にする（点と点の真ん中を通す） */
function path(pts: Pt[]): string {
  const mid = (i: number) => {
    const [a, b] = [pts[i % pts.length], pts[(i + 1) % pts.length]];
    return `${num((a[0] + b[0]) / 2)} ${num((a[1] + b[1]) / 2)}`;
  };
  return `M${mid(0)}${pts.map((_, i) => {
    const [x, y] = pts[(i + 1) % pts.length];
    return `Q${num(x)} ${num(y)} ${mid(i + 1)}`;
  }).join("")}Z`;
}

/** 1本の線を、太さの変わる細長い形にする（描き始めと終わりは細い） */
function strokePath(s: string, w: number): string {
  const raw = parse(s);
  const seed = raw[0][0] * 1.7 + raw[0][1] * 2.3 + raw.length;
  const pts = smooth(raw, false).map(([x, y], i): Pt => [
    x + Math.sin(i * 0.55 + seed) * 0.28 * w,
    y + Math.sin(i * 0.47 + seed * 1.9) * 0.28 * w,
  ]);
  const last = pts.length - 1;
  const left: Pt[] = [];
  const right: Pt[] = [];
  pts.forEach(([x, y], i) => {
    const [px, py] = pts[Math.max(0, i - 1)];
    const [qx, qy] = pts[Math.min(last, i + 1)];
    const len = Math.hypot(qx - px, qy - py) || 1;
    const end = Math.min(1, 0.4 + Math.min(i, last - i) * 0.22);
    const half = (w / 2) * end * (1 + 0.24 * Math.sin(i * 0.23 + seed));
    const [nx, ny] = [(-(qy - py) / len) * half, ((qx - px) / len) * half];
    left.push([x + nx, y + ny]);
    right.push([x - nx, y - ny]);
  });
  return path([...left, ...right.reverse()]);
}

/** ペンの線 */
export function Ink({ d, w = 1.35, color = INK }: { d: string; w?: number; color?: string }) {
  return <path d={d.split(";").map((s) => strokePath(s, w)).join("")} fill={color} />;
}

/** 色の面。線とわざとずらして置き、塗り残しを作る */
export function Wash({ d, fill }: { d: string; fill: string }) {
  return <path d={d.split(";").map((s) => path(smooth(parse(s), true))).join("")} fill={fill} />;
}

/** 絵の紙。飾りの絵なので読み上げない */
export function Paper({ w, h = w, className, children }: { w: number; h?: number; className?: string; children: ReactNode }) {
  return (
    <svg aria-hidden viewBox={`0 0 ${w} ${h}`} className={className}>
      {children}
    </svg>
  );
}
