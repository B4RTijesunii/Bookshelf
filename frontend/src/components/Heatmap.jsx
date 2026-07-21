import { useMemo } from "react";

// GitHub-contribution-style calendar heatmap. Takes the sparse {date,
// pagesRead} list from the API and fills in a full year grid (Sun-first
// weeks, left-to-right by week) so empty days render as faint cells
// rather than being missing entirely.
export default function Heatmap({ year, days }) {
  const { weeks, monthLabels } = useMemo(
    () => buildYearGrid(year, days),
    [year, days],
  );

  return (
    <div className="overflow-x-auto">
      <div className="inline-flex flex-col gap-1">
        {/* Month labels */}
        <div className="flex gap-1 pl-1">
          {monthLabels.map((m, i) => (
            <div
              key={i}
              style={{ width: `${m.span * 13}px` }}
              className="text-[10px] text-muted-2"
            >
              {m.label}
            </div>
          ))}
        </div>

        <div className="flex gap-1">
          {weeks.map((week, wi) => (
            <div key={wi} className="flex flex-col gap-1">
              {week.map((cell, di) => (
                <div
                  key={di}
                  title={cell ? `${cell.date}: ${cell.pagesRead} pages` : ""}
                  className={`w-3 h-3 rounded-sm ${cell ? intensityClass(cell.pagesRead) : "bg-transparent"}`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function intensityClass(pagesRead) {
  if (pagesRead <= 0) return "bg-border-2";
  if (pagesRead < 15) return "bg-accent/25";
  if (pagesRead < 30) return "bg-accent/50";
  if (pagesRead < 50) return "bg-accent/75";
  return "bg-accent";
}

function buildYearGrid(year, days) {
  const activityByDate = new Map(days.map((d) => [d.date, d.pagesRead]));

  const jan1 = new Date(Date.UTC(year, 0, 1));
  const dec31 = new Date(Date.UTC(year, 11, 31));
  const startPad = jan1.getUTCDay(); // 0 = Sunday

  const cells = [];
  for (let i = 0; i < startPad; i++) cells.push(null);

  const cursor = new Date(jan1);
  while (cursor <= dec31) {
    const key = cursor.toISOString().slice(0, 10);
    cells.push({
      date: key,
      pagesRead: activityByDate.get(key) ?? 0,
      month: cursor.getUTCMonth(),
    });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  // Month labels: find which week column each month first appears in
  const monthNames = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const monthLabels = [];
  let lastMonth = -1;
  let spanStart = 0;
  weeks.forEach((week, wi) => {
    const firstReal = week.find((c) => c);
    if (firstReal && firstReal.month !== lastMonth) {
      if (lastMonth !== -1)
        monthLabels.push({
          label: monthNames[lastMonth],
          span: wi - spanStart,
        });
      lastMonth = firstReal.month;
      spanStart = wi;
    }
  });
  if (lastMonth !== -1)
    monthLabels.push({
      label: monthNames[lastMonth],
      span: weeks.length - spanStart,
    });

  return { weeks, monthLabels };
}
