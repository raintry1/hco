import type { AnalyticsDailyPoint } from '@/lib/analytics';

/**
 * Dependency-free SVG area chart of daily page views. Rendered on the server
 * (no client JS) and scaled with a viewBox so it stays responsive.
 */
export function TrafficChart({ data }: { data: AnalyticsDailyPoint[] }) {
  if (data.length === 0) return null;

  const width = 760;
  const height = 240;
  const padTop = 16;
  const padBottom = 28;
  const plotHeight = height - padTop - padBottom;

  const maxViews = Math.max(...data.map((d) => d.views), 1);
  const stepX = data.length > 1 ? width / (data.length - 1) : 0;

  const points = data.map((d, i) => {
    const x = data.length > 1 ? i * stepX : width / 2;
    const y = padTop + plotHeight - (d.views / maxViews) * plotHeight;
    return { x, y, ...d };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${width} ${padTop + plotHeight} L 0 ${
    padTop + plotHeight
  } Z`;

  const total = data.reduce((sum, d) => sum + d.views, 0);
  const first = data[0]?.date ?? '';
  const last = data[data.length - 1]?.date ?? '';

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full"
        role="img"
        aria-label={`Daily page views from ${first} to ${last}; ${total} views in total.`}
      >
        {[0, 0.5, 1].map((t) => {
          const y = padTop + plotHeight * t;
          return (
            <line
              key={t}
              x1={0}
              x2={width}
              y1={y}
              y2={y}
              className="stroke-border"
              strokeWidth={1}
              strokeDasharray={t === 1 ? undefined : '4 6'}
            />
          );
        })}

        <path d={areaPath} className="fill-primary/15" />
        <path
          d={linePath}
          fill="none"
          className="stroke-primary"
          strokeWidth={2.5}
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {points.map((p) => (
          <circle key={p.date} cx={p.x} cy={p.y} r={2.5} className="fill-primary" />
        ))}

        <text x={2} y={padTop - 4} className="fill-muted-foreground text-[11px]">
          {maxViews}
        </text>
        <text
          x={2}
          y={height - 8}
          className="fill-muted-foreground text-[11px]"
        >
          {first}
        </text>
        <text
          x={width}
          y={height - 8}
          textAnchor="end"
          className="fill-muted-foreground text-[11px]"
        >
          {last}
        </text>
      </svg>
    </div>
  );
}
