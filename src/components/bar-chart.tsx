// A single-series column chart with no chart library: CSS bars, a hover/focus
// tooltip per column, and the same numbers in a table underneath.

export type Bar = { key: string; label: string; n: number };

export function BarChart({
  title,
  data,
  unit,
}: {
  title: string;
  data: Bar[];
  unit: [singular: string, plural: string];
}) {
  const max = Math.max(1, ...data.map((d) => d.n));
  const total = data.reduce((s, d) => s + d.n, 0);
  const peak = data.reduce((a, b) => (b.n > a.n ? b : a), data[0]);
  const every = Math.ceil(data.length / 8); // at most ~8 axis labels
  const count = (n: number) =>
    `${n.toLocaleString("en-PH")} ${n === 1 ? unit[0] : unit[1]}`;

  return (
    <figure className="grid gap-3">
      <figcaption className="sr-only">
        {title}. Total {count(total)}
        {peak?.n ? `, highest ${count(peak.n)} at ${peak.label}` : ""}. The
        table below has every value.
      </figcaption>
      <div aria-hidden className="grid grid-cols-[auto_1fr] gap-x-2">
        <div className="flex h-48 flex-col justify-between text-right text-xs text-muted-foreground">
          <span>{max.toLocaleString("en-PH")}</span>
          <span>0</span>
        </div>
        <div className="relative flex h-48 items-end gap-0.5 border-b border-input">
          <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-border" />
          {data.map((d) => (
            <div
              key={d.key}
              className="group relative flex h-full flex-1 items-end justify-center"
            >
              {d.n > 0 && (
                <div
                  className="w-full max-w-6 rounded-t-[4px] bg-plate-blue group-hover:bg-accent-foreground"
                  style={{ height: `${(d.n / max) * 100}%` }}
                />
              )}
              <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded-md border bg-popover px-2 py-1 text-xs whitespace-nowrap text-popover-foreground shadow-sm group-hover:block">
                {d.label}: {count(d.n)}
              </span>
            </div>
          ))}
        </div>
        <div />
        <div className="flex gap-0.5 pt-1 text-xs text-muted-foreground">
          {data.map((d, i) => (
            <span
              key={d.key}
              className="flex-1 overflow-visible text-center whitespace-nowrap"
            >
              {i % every === 0 ? d.label : ""}
            </span>
          ))}
        </div>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
          Show as a table
        </summary>
        <table className="mt-2 w-full max-w-sm">
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr className="border-b text-left text-muted-foreground">
              <th className="py-1 font-medium">Period</th>
              <th className="py-1 text-right font-medium">Check-ins</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.key} className="border-b last:border-0">
                <td className="py-1">{d.label}</td>
                <td className="py-1 text-right">
                  {d.n.toLocaleString("en-PH")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
