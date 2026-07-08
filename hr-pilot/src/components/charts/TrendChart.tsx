"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  history: number[];
  cycles: string[];
  color?: string;
  className?: string;
};

const VIEW_W = 340;
const VIEW_H = 132;

function fmt(v: number) {
  return (Math.round(v * 10) / 10).toFixed(1);
}
function pct(x: number, dim: number) {
  return ((x / dim) * 100).toFixed(2) + "%";
}

/** Faithful port of TrendChart.dc.html's animated cycle-over-cycle line chart. */
export function TrendChart({ history, cycles, color = "var(--accent)", className }: Props) {
  const [t, setT] = useState(0);
  const [hover, setHover] = useState(-1);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const start = performance.now();
    const dur = 1100;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      setT(1 - Math.pow(1 - p, 3));
      if (p < 1) rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const n = history.length;
  if (n < 2) {
    return (
      <div className={className} style={{ minHeight: 18, textAlign: "center", fontSize: 11, opacity: 0.5 }}>
        Not enough cycles yet to chart growth.
      </div>
    );
  }

  let lo = Math.min(...history) - 0.6;
  let hi = Math.max(...history) + 0.5;
  lo = Math.floor(lo * 2) / 2;
  hi = Math.ceil(hi * 2) / 2;
  const y = (v: number) => 102 - ((v - lo) * 84) / (hi - lo);
  const xs = (i: number) => 44 + (i * 262) / (n - 1);
  const pts = history.map((v, i) => ({ x: xs(i), y: y(v) }));

  let L = 0;
  for (let i = 1; i < n; i++) L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);

  const grid = [];
  for (let g = lo + 0.5; g < hi + 0.001; g += 0.5) {
    grid.push({ key: g, y: y(g).toFixed(1), lx: pct(23, VIEW_W), ly: pct(y(g), VIEW_H), label: g.toFixed(1) });
  }

  const dots = pts.map((p, i) => {
    const isLast = i === n - 1;
    const hot = i === hover;
    const visible = t >= i / (n - 1) - 0.001;
    return {
      key: i,
      x: p.x.toFixed(1),
      y: p.y.toFixed(1),
      lx: pct(p.x, VIEW_W),
      vly: pct(p.y - 8, VIEW_H),
      cly: pct(114, VIEW_H),
      r: isLast ? 4 : hot ? 3.5 : 2.5,
      hr: isLast ? 6.5 : 5,
      ringR: isLast ? 8 : 0,
      opacity: visible ? 1 : 0,
      val: fmt(history[i]),
      topOpacity: visible ? (hot || isLast ? 1 : 0.55) : 0,
      cyc: cycles[i] || "",
      labelOpacity: hot ? 0.9 : 0.5,
    };
  });

  const areaPoints =
    pts.map((p) => p.x.toFixed(1) + "," + p.y.toFixed(1)).join(" ") +
    ` ${pts[n - 1].x.toFixed(1)},102 ${pts[0].x.toFixed(1)},102`;
  const linePoints = pts.map((p) => p.x.toFixed(1) + "," + p.y.toFixed(1)).join(" ");

  let detailText: string;
  if (hover >= 0) {
    const d = hover > 0 ? history[hover] - history[hover - 1] : null;
    detailText = (cycles[hover] || "") + " — " + fmt(history[hover]) + (d == null ? "" : " · " + (d >= 0 ? "+" : "−") + fmt(Math.abs(d)) + " vs previous");
  } else {
    const total = history[n - 1] - history[0];
    detailText = (total >= 0 ? "+" : "−") + fmt(Math.abs(total)) + " across " + n + " cycles";
  }

  return (
    <div className={className} style={{ width: "100%" }}>
      <div style={{ position: "relative" }}>
        <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} style={{ width: "100%", height: "auto", display: "block" }}>
          {grid.map((g) => (
            <line key={g.key} x1={26} y1={g.y} x2={312} y2={g.y} stroke="var(--hairline)" strokeOpacity={0.12} strokeWidth={0.5} />
          ))}
          <polygon points={areaPoints} fill={color} fillOpacity={0.05} style={{ opacity: t, transition: "opacity 520ms var(--ease-luxury)" }} />
          <polyline points={linePoints} fill="none" stroke={color} strokeWidth={1.5} strokeDasharray={Math.ceil(L)} strokeDashoffset={(L * (1 - t)).toFixed(1)} />
          {dots.map((d) => (
            <g key={d.key}>
              <circle cx={d.x} cy={d.y} r={d.ringR} fill="none" stroke={color} strokeWidth={0.75} opacity={d.opacity} style={{ transition: "opacity 280ms var(--ease-luxury)" }} />
              <circle cx={d.x} cy={d.y} r={d.hr} fill="var(--surface-card)" opacity={d.opacity} />
              <circle cx={d.x} cy={d.y} r={d.r} fill={color} opacity={d.opacity} style={{ transition: "opacity 280ms var(--ease-luxury)" }} />
            </g>
          ))}
          {pts.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={16} fill="transparent" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(-1)} />
          ))}
        </svg>
        {grid.map((g) => (
          <div key={g.key} style={{ position: "absolute", left: g.lx, top: g.ly, transform: "translate(-100%,-50%)", fontFamily: "var(--font-body)", fontSize: 8, color: "var(--text-primary)", opacity: 0.35, pointerEvents: "none" }}>
            {g.label}
          </div>
        ))}
        {dots.map((d) => (
          <div key={d.key}>
            <div style={{ position: "absolute", left: d.lx, top: d.vly, transform: "translate(-50%,-100%)", fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 13, color: "var(--text-primary)", opacity: d.topOpacity, whiteSpace: "nowrap", pointerEvents: "none", transition: "opacity 280ms var(--ease-luxury)" }}>
              {d.val}
            </div>
            <div style={{ position: "absolute", left: d.lx, top: d.cly, transform: "translate(-50%,0)", fontFamily: "var(--font-body)", fontSize: 9, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--text-primary)", opacity: d.labelOpacity, whiteSpace: "nowrap", pointerEvents: "none", transition: "opacity 280ms var(--ease-luxury)" }}>
              {d.cyc}
            </div>
          </div>
        ))}
      </div>
      <div style={{ minHeight: 18, textAlign: "center", fontFamily: "var(--font-body)", fontSize: 11, lineHeight: "18px", letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--text-primary)", opacity: 0.7, marginTop: 4 }}>
        {detailText}
      </div>
    </div>
  );
}
