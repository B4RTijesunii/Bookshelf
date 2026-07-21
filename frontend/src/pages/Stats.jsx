import { useState, useEffect } from "react";
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { Sparkles } from "lucide-react";
import { api } from "../lib/api.js";
import Heatmap from "../components/Heatmap.jsx";
import WrappedCard from "../components/WrappedCard.jsx";

const CHART_COLORS = [
  "#E31C79",
  "#1F3B57",
  "#2E4A2E",
  "#7A2E2E",
  "#4A2E57",
  "#6B4A3A",
];
const MONTH_LABELS = [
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

export default function Stats() {
  const now = new Date();
  const year = now.getFullYear();

  const [periodType, setPeriodType] = useState("year"); // 'year' | 'month'
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1); // 1-12

  const [summary, setSummary] = useState(null);
  const [heatmap, setHeatmap] = useState(null);
  const [pace, setPace] = useState(null);
  const [error, setError] = useState(null);
  const [wrappedOpen, setWrappedOpen] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const [summaryRes, heatmapRes, paceRes] = await Promise.all([
          api.stats.summary(
            year,
            periodType === "month" ? selectedMonth : null,
          ),
          api.stats.heatmap(year),
          api.stats.pace(year),
        ]);
        setSummary(summaryRes);
        setHeatmap(heatmapRes);
        setPace(paceRes);
      } catch (err) {
        setError(err.message);
      }
    }
    load();
  }, [year, periodType, selectedMonth]);

  if (error) {
    return (
      <div className="p-8">
        <p className="text-sm text-red-600">
          Couldn't load your stats: {error}
        </p>
      </div>
    );
  }

  if (!summary || !heatmap || !pace) {
    return (
      <div className="p-8">
        <p className="text-sm text-muted">Crunching your reading data...</p>
      </div>
    );
  }

  const genreData = Object.entries(summary.genreCounts).map(
    ([name, value]) => ({ name, value }),
  );
  const ratingData = Object.entries(summary.ratingDistribution).map(
    ([stars, count]) => ({ stars: `${stars}★`, count }),
  );
  const paceData = pace.months.map((m) => ({
    month: MONTH_LABELS[m.month - 1],
    Actual: m.cumulativeCompleted,
    Goal: m.idealCumulative,
  }));

  // Busiest single reading day — filtered to the selected month if that's
  // the active period, otherwise across the whole year.
  const relevantDays =
    periodType === "month"
      ? heatmap.days.filter((d) => Number(d.date.slice(5, 7)) === selectedMonth)
      : heatmap.days;
  const busiestDay = relevantDays.reduce(
    (max, d) => (!max || d.pagesRead > max.pagesRead ? d : max),
    null,
  );

  return (
    <div className="p-8 max-w-5xl">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
        <h1 className="font-display text-2xl font-bold">
          Your {periodType === "month" ? MONTH_LABELS[selectedMonth - 1] : year}{" "}
          in reading
        </h1>
        <button
          onClick={() => setWrappedOpen(true)}
          className="flex items-center gap-1.5 bg-accent text-white text-sm px-4 py-2 rounded-lg font-medium"
        >
          <Sparkles size={14} /> View your Wrapped
        </button>
      </div>

      <div className="flex items-center gap-2 mb-8">
        <div className="flex gap-1 bg-surface rounded-lg p-1">
          <button
            onClick={() => setPeriodType("year")}
            className={`text-xs px-3 py-1.5 rounded-md font-medium transition-colors ${
              periodType === "year" ? "bg-background shadow-sm" : "text-muted"
            }`}
          >
            Year
          </button>
          <button
            onClick={() => setPeriodType("month")}
            className={`text-xs px-3 py-1.5 rounded-md font-medium transition-colors ${
              periodType === "month" ? "bg-background shadow-sm" : "text-muted"
            }`}
          >
            Month
          </button>
        </div>

        {periodType === "month" && (
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            className="text-xs border border-border rounded-lg px-2.5 py-1.5 bg-background"
          >
            {MONTH_LABELS.map((label, i) => (
              <option key={i} value={i + 1}>
                {label}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
        <StatCard label="Books read" value={summary.booksRead} />
        <StatCard
          label="Pages read"
          value={summary.totalPagesRead.toLocaleString()}
        />
        <StatCard
          label="Avg rating"
          value={summary.avgRating ? `${summary.avgRating} ★` : "—"}
        />
        <StatCard
          label="Most-read author"
          value={summary.mostReadAuthor?.author || "—"}
          small
        />
      </div>

      {/* Genre + rating charts */}
      <div className="grid md:grid-cols-2 gap-8 mb-10">
        <div>
          <h2 className="text-sm font-medium mb-3">Genres</h2>
          {genreData.length === 0 ? (
            <p className="text-sm text-muted-2">
              No finished books yet this year.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={genreData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={45}
                  outerRadius={80}
                  paddingAngle={2}
                >
                  {genreData.map((_, i) => (
                    <Cell
                      key={i}
                      fill={CHART_COLORS[i % CHART_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        <div>
          <h2 className="text-sm font-medium mb-3">Ratings</h2>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={ratingData}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#DEDBD3"
              />
              <XAxis
                dataKey="stars"
                tick={{ fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={24}
              />
              <Tooltip />
              <Bar dataKey="count" fill="#E31C79" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Pace vs goal */}
      <div className="mb-10">
        <h2 className="text-sm font-medium mb-3">Pace vs. goal</h2>
        {pace.targetBooks === 0 ? (
          <p className="text-sm text-muted-2">
            Set a reading goal to see your pace here.
          </p>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={paceData}>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#DEDBD3"
              />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={24}
              />
              <Tooltip />
              <Line
                type="monotone"
                dataKey="Goal"
                stroke="#8A8680"
                strokeDasharray="4 4"
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="Actual"
                stroke="#E31C79"
                strokeWidth={2.5}
                dot={{ r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Heatmap */}
      <div>
        <h2 className="text-sm font-medium mb-3">Reading activity</h2>
        <Heatmap year={year} days={heatmap.days} />
      </div>

      {wrappedOpen && (
        <WrappedCard
          summary={summary}
          year={year}
          busiestDay={busiestDay}
          onClose={() => setWrappedOpen(false)}
        />
      )}
    </div>
  );
}

function StatCard({ label, value, small }) {
  return (
    <div className="bg-surface rounded-xl p-4">
      <p className="text-xs text-muted-2 mb-1">{label}</p>
      <p
        className={`font-display font-bold ${small ? "text-base" : "text-xl"} truncate`}
      >
        {value}
      </p>
    </div>
  );
}
