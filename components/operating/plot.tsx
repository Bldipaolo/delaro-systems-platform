"use client";
import { useId, useState } from "react";

export type Reading = {
  date: string;
  value: number;
  prior?: number;
  lower?: number;
  failure?: number;
  missing?: boolean;
  details: string[];
};
export function Plot({
  points,
  label,
  format,
  formatDate = (date) => date,
  onChoose,
  wholeTicks = false,
  scaleMax = 0,
  fresh = false,
  bars = false,
  pinned,
  reference = [],
  deployment,
}: {
  reference?: { value: number; color: string }[];
  deployment?: string | null;
  points: Reading[];
  label: string;
  format: (n: number) => string;
  formatDate?: (date: string) => string;
  onChoose?: (date: string) => void;
  wholeTicks?: boolean;
  scaleMax?: number;
  fresh?: boolean;
  bars?: boolean;
  pinned?: string | null;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const id = useId();
  if (!points.length) return <p className="op-empty">No measured periods available.</p>;
  const domain = [
    ...points.flatMap((p) => (p.prior === undefined ? [p.value] : [p.value, p.prior])),
    ...reference.map((r) => r.value),
  ];
  const min = Math.min(0, ...domain),
    peak = Math.max(0, scaleMax, ...domain) || (min < 0 ? 0 : 1),
    max = wholeTicks ? Math.ceil(peak / 3) * 3 : peak;
  const start = Date.parse(points[0].date),
    span = Date.parse(points.at(-1)!.date) - start;
  const inset = bars ? 450 / points.length : 0;
  const x = (i: number) =>
    span ? inset + ((Date.parse(points[i].date) - start) / span) * (1000 - inset * 2) : 500;
  const y = (n: number) => 164 - ((n - min) / (max - min || 1)) * 152;
  const deployed = deployment && span ? (Date.parse(deployment) - start) / span : -1;
  const priorPath = points
    .map((p, i) =>
      p.prior == null ? "" : (i && points[i - 1].prior != null ? "L" : "M") + x(i) + " " + y(p.prior),
    )
    .join(" ");
  const path = points
    .map((p, i) => (p.missing ? "" : (i && !points[i - 1].missing ? "L" : "M") + x(i) + " " + y(p.value)))
    .join(" ");
  const band =
    !bars && points.every((p) => p.lower != null)
      ? points
          .map((p, i) => "L" + x(i) + " " + y(p.lower!))
          .reverse()
          .join(" ")
      : null;
  const ticks = [0];
  for (let i = 1; i < points.length - 1; i++)
    if (x(i) - x(ticks.at(-1)!) >= 140 && x(i) <= x(points.length - 1) - 140) ticks.push(i);
  if (points.length > 1 && span) ticks.push(points.length - 1);
  const levels = Array.from({ length: 4 }, (_, i) => max - ((max - min) * i) / 3);
  const chosen = pinned ? points.findIndex((point) => point.date === pinned) : -1;
  const index = Math.min(selected ?? (chosen >= 0 ? chosen : points.length - 1), points.length - 1),
    active = points[index];
  return (
    <div className="instrument">
      <div className="instrument-axis" aria-hidden="true">
        {levels.map((n, i) => (
          <span key={i}>{format(n)}</span>
        ))}
      </div>
      <div
        className="instrument-plot"
        role="slider"
        aria-label={
          label +
          " timeline. Use arrow keys to inspect readings." +
          (onChoose ? " Press Enter for details." : "")
        }
        tabIndex={0}
        aria-valuemin={1}
        aria-valuemax={points.length}
        aria-valuenow={index + 1}
        aria-valuetext={[formatDate(active.date), ...active.details].join(", ")}
        onFocus={() => setSelected(index)}
        onBlur={() => setSelected(null)}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") setSelected(null);
        }}
        onClick={(e) => onChoose?.(points[nearest(e)].date)}
        onPointerMove={inspect}
        onPointerDown={inspect}
        onKeyDown={(e) => {
          if (e.key === "Enter" && onChoose) {
            e.preventDefault();
            onChoose(active.date);
            return;
          }
          const next = {
            ArrowLeft: index - 1,
            ArrowRight: index + 1,
            Home: 0,
            End: points.length - 1,
            Escape: null,
          };
          if (Object.hasOwn(next, e.key)) {
            e.preventDefault();
            const n = next[e.key as keyof typeof next];
            setSelected(n === null ? null : Math.max(0, Math.min(points.length - 1, n)));
          }
        }}
      >
        <svg viewBox="0 0 1000 176" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id={id} x2="0" y2="1" gradientUnits="objectBoundingBox">
              <stop stopColor="currentColor" stopOpacity={bars ? 0.94 : 0.34} />
              <stop offset="1" stopColor="currentColor" stopOpacity={bars ? 0.4 : 0.015} />
            </linearGradient>
          </defs>
          {[12, 62.67, 113.33, 164].map((v) => (
            <line className="instrument-grid" key={v} x2="1000" y1={v} y2={v} />
          ))}
          {bars ? (
            points.map((p, i) => (
              <rect
                key={p.date}
                x={x(i) - 250 / points.length}
                width={500 / points.length}
                rx="4"
                y={Math.min(y(0), y(p.value))}
                height={Math.abs(y(0) - y(p.value))}
                fill={"url(#" + id + ")"}
              />
            ))
          ) : (
            <>
              {!points.some((p) => p.missing) && (
                <path
                  className="instrument-area"
                  fill={"url(#" + id + ")"}
                  d={
                    band
                      ? path + " " + band + " Z"
                      : path + " L" + x(points.length - 1) + " " + y(0) + " L" + x(0) + " " + y(0) + " Z"
                  }
                />
              )}
              {band && (
                <path
                  d={band.replace(/^L/, "M")}
                  stroke="currentColor"
                  strokeWidth="1.5"
                  vectorEffect="non-scaling-stroke"
                  strokeDasharray="4 4"
                  fill="none"
                />
              )}
              <path className="instrument-line" pathLength="1" d={path} />
            </>
          )}
          {priorPath.trim() && (
            <path
              d={priorPath}
              fill="none"
              stroke="var(--op-neutral)"
              strokeDasharray="5 4"
              vectorEffect="non-scaling-stroke"
            />
          )}
          {reference.map((r, i) => (
            <line key={i} stroke={r.color} strokeDasharray="6 5" y1={y(r.value)} y2={y(r.value)} x2="1000" />
          ))}
          {deployed >= 0 && deployed <= 1 && (
            <line className="instrument-guide" x1={1000 * deployed} x2={1000 * deployed} y2="176" />
          )}
          {points.map((p, i) =>
            p.failure ? (
              <line
                className="instrument-failure"
                key={p.date}
                x1={x(i)}
                x2={x(i)}
                y1={y(0)}
                y2={y(p.failure)}
              />
            ) : null,
          )}
          {selected !== null && <line className="instrument-guide" x1={x(index)} x2={x(index)} y2="176" />}
        </svg>
        {!bars &&
          (points.length <= 12 || points.some((p) => p.missing)) &&
          points.map(
            (p, i) =>
              !p.missing && (
                <i
                  aria-hidden="true"
                  key={i}
                  className="instrument-milestone"
                  style={{ left: x(i) / 10 + "%", top: (y(p.value) / 176) * 100 + "%" }}
                />
              ),
          )}
        {active.lower != null && (
          <i
            className="instrument-milestone"
            aria-hidden="true"
            style={{ left: x(index) / 10 + "%", top: (y(active.lower) / 176) * 100 + "%" }}
          />
        )}
        {!active.missing && !bars && (
          <i
            className="instrument-point"
            data-fresh={fresh && index === points.length - 1}
            style={{ left: x(index) / 10 + "%", top: (y(active.value) / 176) * 100 + "%" }}
          />
        )}
      </div>
      <footer>
        {ticks.map((i) => (
          <time key={i} style={{ left: x(i) / 10 + "%" }} dateTime={points[i].date}>
            {formatDate(points[i].date)}
          </time>
        ))}
      </footer>
      {(selected !== null || chosen >= 0) && (
        <div
          className="instrument-tip"
          data-pinned={selected === null}
          style={{
            [x(index) > 500 ? "right" : "left"]: (x(index) > 500 ? 100 - x(index) / 10 : x(index) / 10) + "%",
          }}
        >
          <strong>{formatDate(active.date)}</strong>
          {active.details.map((s) => (
            <span key={s}>{s}</span>
          ))}
        </div>
      )}
    </div>
  );
  function nearest(e: React.MouseEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect(),
      target = ((e.clientX - r.left) / r.width) * 1000;
    return points.reduce(
      (best, _, i) => (Math.abs(x(i) - target) < Math.abs(x(best) - target) ? i : best),
      0,
    );
  }
  function inspect(e: React.PointerEvent<HTMLDivElement>) {
    setSelected(nearest(e));
  }
}
