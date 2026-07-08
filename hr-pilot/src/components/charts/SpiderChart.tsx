"use client";

import { useEffect, useRef, useState } from "react";

export type SpiderSeries = {
  name: string;
  color: string;
  values: number[];
  fillOpacity?: number;
};

type Props = {
  labels: string[];
  series: SpiderSeries[];
  benchmark?: number[] | null;
  title?: string;
  showLabels?: boolean;
  showValues?: boolean;
  showLegend?: boolean;
  max?: number;
  className?: string;
};

const CX = 170;
const CY = 150;
const R = 96;
const LR = 116;
const VIEW_W = 340;
const VIEW_H = 300;

function fmt(v: number) {
  return (Math.round(v * 10) / 10).toFixed(1);
}
function pct(x: number, dim: number) {
  return ((x / dim) * 100).toFixed(2) + "%";
}

/** Faithful port of SpiderChart.dc.html's animated/hoverable radar chart. */
export function SpiderChart({
  labels,
  series,
  benchmark = null,
  title,
  showLabels = true,
  showValues,
  showLegend = true,
  max = 5,
  className,
}: Props) {
  const [t, setT] = useState(0);
  const [hover, setHover] = useState(-1);
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const start = performance.now();
    const dur = 900;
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

  const activeSeries = series.filter((s) => s && s.values);
  const n = Math.max(labels.length, 3);
  const pt = (i: number, v: number): [number, number] => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const r = (R * v) / max;
    return [CX + r * Math.cos(a), CY + r * Math.sin(a)];
  };
  const ptsStr = (vals: number[]) => vals.map((v, i) => pt(i, v).map((x) => x.toFixed(1)).join(",")).join(" ");

  const rings = [];
  for (let k = 1; k <= max; k++) {
    rings.push({
      key: k,
      points: ptsStr(labels.map(() => k)),
      fill: k % 2 === 0 ? "var(--text-primary)" : "none",
      fillOpacity: k % 2 === 0 ? 0.02 : 0,
    });
  }

  const scaleTicks = [];
  for (let k = 1; k <= max; k++) {
    scaleTicks.push({ key: k, n: k, lx: pct(174, VIEW_W), ly: pct(CY - (R * k) / max + 1, VIEW_H) });
  }

  const axes = labels.map((_, i) => {
    const p = pt(i, max);
    const hot = i === hover;
    return {
      key: i,
      x: p[0].toFixed(1),
      y: p[1].toFixed(1),
      stroke: hot ? "var(--accent)" : "var(--hairline)",
      opacity: hot ? 0.6 : 0.14,
      width: hot ? 1 : 0.5,
    };
  });

  const firstVals = activeSeries.length ? activeSeries[0].values : null;
  const labelList = labels.map((text, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const x = CX + LR * Math.cos(a);
    let y = CY + LR * Math.sin(a);
    const c = Math.cos(a);
    const s = Math.sin(a);
    const transform = c > 0.3 ? "translate(0,-50%)" : c < -0.3 ? "translate(-100%,-50%)" : "translate(-50%,-50%)";
    const textAlign: "left" | "right" | "center" = c > 0.3 ? "left" : c < -0.3 ? "right" : "center";
    if (s < -0.5) y -= 6;
    else if (s > 0.5) y += 6;
    return {
      key: i,
      text,
      lx: pct(x, VIEW_W),
      ly: pct(y, VIEW_H),
      vly: pct(y + (text.length > 9 ? 22 : 14), VIEW_H),
      transform,
      textAlign,
      opacity: i === hover ? 1 : 0.6,
      val: firstVals ? fmt(firstVals[i]) : "",
      valOpacity: i === hover ? 1 : 0.75,
    };
  });

  const shapes = activeSeries.map((sr) => ({
    name: sr.name,
    color: sr.color,
    fillOpacity: sr.fillOpacity == null ? 0.12 : sr.fillOpacity,
    opacity: hidden[sr.name] ? 0.08 : 1,
    points: ptsStr(sr.values.map((v) => v * t)),
    dots: sr.values.map((v, i) => {
      const p = pt(i, v * t);
      const hot = i === hover;
      return { key: i, x: p[0].toFixed(1), y: p[1].toFixed(1), r: hot ? 4 : 2.5, hr: hot ? 6.5 : 5 };
    }),
  }));

  const legend = activeSeries.map((sr) => ({
    name: sr.name,
    color: sr.color,
    dash: "solid",
    opacity: hidden[sr.name] ? 0.35 : 1,
  }));
  if (benchmark) legend.push({ name: "Role benchmark", color: "var(--text-primary)", dash: "dashed", opacity: 1 });

  const hits = labels.map((_, i) => {
    const p = pt(i, max);
    return { key: i, x: p[0].toFixed(1), y: p[1].toFixed(1) };
  });

  let detailText = "";
  if (hover >= 0) {
    const parts = activeSeries.filter((sr) => !hidden[sr.name]).map((sr) => sr.name + " " + fmt(sr.values[hover]));
    if (benchmark) parts.push("Benchmark " + fmt(benchmark[hover]));
    detailText = labels[hover] + " — " + parts.join(" · ");
  }

  const showLegendVal = showLegend && legend.length > 0;
  const showValuesVal = (showValues ?? activeSeries.length === 1) && showLabels;

  return (
    <div className={className} style={{ width: "100%" }}>
      {title && (
        <div style={{ fontFamily: "var(--font-body)", fontSize: 12, lineHeight: "18px", letterSpacing: "var(--track-wide)", textTransform: "uppercase", color: "var(--text-primary)", opacity: 0.6, marginBottom: 10 }}>
          {title}
        </div>
      )}
      <div style={{ position: "relative", containerType: "inline-size" }}>
        <svg viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} style={{ width: "100%", height: "auto", display: "block" }}>
          {rings.map((r) => (
            <polygon key={r.key} points={r.points} fill={r.fill} fillOpacity={r.fillOpacity} stroke="var(--hairline)" strokeOpacity={0.14} strokeWidth={0.5} />
          ))}
          {axes.map((ax) => (
            <line key={ax.key} x1={CX} y1={CY} x2={ax.x} y2={ax.y} stroke={ax.stroke} strokeOpacity={ax.opacity} strokeWidth={ax.width} style={{ transition: "stroke-opacity 280ms var(--ease-luxury)" }} />
          ))}
          {benchmark && (
            <polygon points={ptsStr(benchmark.map((v) => v * t))} fill="none" stroke="var(--text-primary)" strokeOpacity={0.35} strokeWidth={1} strokeDasharray="3 4" />
          )}
          {shapes.map((sh) => (
            <g key={sh.name} style={{ opacity: sh.opacity, transition: "opacity 280ms var(--ease-luxury)" }}>
              <polygon points={sh.points} fill={sh.color} fillOpacity={sh.fillOpacity} stroke={sh.color} strokeWidth={1.5} />
              {sh.dots.map((d) => (
                <g key={d.key}>
                  <circle cx={d.x} cy={d.y} r={d.hr} fill="var(--surface-card)" />
                  <circle cx={d.x} cy={d.y} r={d.r} fill={sh.color} />
                </g>
              ))}
            </g>
          ))}
          {hits.map((h) => (
            <circle key={h.key} cx={h.x} cy={h.y} r={22} fill="transparent" onMouseEnter={() => setHover(h.key)} onMouseLeave={() => setHover(-1)} />
          ))}
        </svg>
        {scaleTicks.map((s) => (
          <div key={s.key} style={{ position: "absolute", left: s.lx, top: s.ly, transform: "translate(0,-50%)", fontFamily: "var(--font-body)", fontSize: "min(7px, 2cqw)", color: "var(--text-primary)", opacity: 0.3, pointerEvents: "none" }}>
            {s.n}
          </div>
        ))}
        {showLabels &&
          labelList.map((lb) => (
            <div key={lb.key}>
              <div
                style={{
                  position: "absolute", left: lb.lx, top: lb.ly, transform: lb.transform,
                  maxWidth: "min(74px, 22cqw)", textAlign: lb.textAlign, lineHeight: 1.25,
                  fontFamily: "var(--font-body)", fontSize: "min(10px, 2.8cqw)", letterSpacing: "0.06em",
                  textTransform: "uppercase", color: "var(--text-primary)", opacity: lb.opacity,
                  pointerEvents: "none", transition: "opacity 280ms var(--ease-luxury)",
                }}
              >
                {lb.text}
              </div>
              {showValuesVal && (
                <div
                  style={{
                    position: "absolute", left: lb.lx, top: lb.vly, transform: lb.transform,
                    fontFamily: "var(--font-display)", fontWeight: 700, fontSize: "min(13px, 3.8cqw)",
                    color: "var(--text-primary)", opacity: lb.valOpacity, whiteSpace: "nowrap",
                    pointerEvents: "none", transition: "opacity 280ms var(--ease-luxury)",
                  }}
                >
                  {lb.val}
                </div>
              )}
            </div>
          ))}
      </div>
      {showLegendVal && (
        <div style={{ minHeight: 18, textAlign: "center", fontFamily: "var(--font-body)", fontSize: 11, lineHeight: "18px", letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--text-primary)", opacity: 0.7, marginTop: 6 }}>
          {detailText}
        </div>
      )}
      {showLegendVal && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px 20px", justifyContent: "center", marginTop: 8 }}>
          {legend.map((lg) => (
            <span
              key={lg.name}
              role="button"
              tabIndex={0}
              onClick={() => setHidden((h) => ({ ...h, [lg.name]: !h[lg.name] }))}
              style={{ display: "inline-flex", alignItems: "center", gap: 8, cursor: "pointer", opacity: lg.opacity, transition: "opacity 280ms var(--ease-luxury)" }}
            >
              <span style={{ display: "inline-block", width: 18, height: 0, borderTop: `2px ${lg.dash} ${lg.color}` }} />
              <span style={{ fontFamily: "var(--font-body)", fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--text-primary)" }}>{lg.name}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
