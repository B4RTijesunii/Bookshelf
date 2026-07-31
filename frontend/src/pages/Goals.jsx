import { useState, useEffect } from "react";
import { Target, Check } from "lucide-react";
import { api } from "../lib/api.js";

export default function Goals() {
  const year = new Date().getFullYear();

  const [goal, setGoal] = useState(null);
  const [booksCompleted, setBooksCompleted] = useState(0);
  const [pace, setPace] = useState(null);
  const [error, setError] = useState(null);

  const [editing, setEditing] = useState(false);
  const [targetDraft, setTargetDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function load() {
    try {
      const res = await api.goals.get(year);
      setGoal(res.goal);
      setBooksCompleted(res.booksCompleted);
      setPace(res.pace);
      setTargetDraft(res.goal ? String(res.goal.targetBooks) : "12");
      setEditing(!res.goal); // no goal set yet — go straight to edit mode
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSave(e) {
    e.preventDefault();
    const target = parseInt(targetDraft, 10);
    if (!Number.isInteger(target) || target < 1) return;

    setSaving(true);
    try {
      await api.goals.set(year, target);
      await load();
      setEditing(false);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (error) {
    return (
      <div className="p-8">
        <p className="text-sm text-red-600">Couldn't load your goal: {error}</p>
      </div>
    );
  }

  if (goal === null && !editing) {
    return (
      <div className="p-8">
        <p className="text-sm text-muted">Loading...</p>
      </div>
    );
  }

  const progressPct = goal
    ? Math.min(100, Math.round((booksCompleted / goal.targetBooks) * 100))
    : 0;

  return (
    <div className="p-8 max-w-lg">
      <div className="flex items-center gap-2 mb-8">
        <Target size={18} className="text-accent" />
        <h1 className="font-display text-2xl font-bold">{year} reading goal</h1>
      </div>

      {!editing && goal && (
        <div>
          <div className="bg-surface rounded-xl p-6 mb-4">
            <p className="text-xs text-muted-2 mb-2">Progress</p>
            <p className="font-display font-bold text-3xl mb-3">
              {booksCompleted}{" "}
              <span className="text-lg text-muted-2 font-normal">
                / {goal.targetBooks} books
              </span>
            </p>
            <div className="h-2.5 rounded-full bg-border-2 overflow-hidden">
              <div
                className="h-full bg-accent rounded-full transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {pace && (
              <p
                className={`text-xs mt-3 font-medium ${
                  pace.status === "ahead"
                    ? "text-accent"
                    : pace.status === "behind"
                      ? "text-muted"
                      : "text-muted"
                }`}
              >
                {pace.status === "ahead" &&
                  `Ahead of pace by ${Math.abs(pace.daysAheadBehind)} day${Math.abs(pace.daysAheadBehind) === 1 ? "" : "s"} 🎉`}
                {pace.status === "behind" &&
                  `${Math.abs(pace.daysAheadBehind)} day${Math.abs(pace.daysAheadBehind) === 1 ? "" : "s"} behind pace — keep going`}
                {pace.status === "on-pace" && "Right on pace"}
              </p>
            )}
          </div>

          <button
            onClick={() => setEditing(true)}
            className="text-sm text-accent underline"
          >
            Change goal
          </button>
        </div>
      )}

      {editing && (
        <form onSubmit={handleSave} className="bg-surface rounded-xl p-6">
          <label className="block text-sm font-medium mb-2">
            How many books do you want to read in {year}?
          </label>
          <div className="flex gap-2">
            <input
              type="number"
              min={1}
              value={targetDraft}
              onChange={(e) => setTargetDraft(e.target.value)}
              className="flex-1 border border-border rounded-lg px-3 py-2.5 text-sm"
              autoFocus
            />
            <button
              type="submit"
              disabled={saving}
              className="bg-accent text-white text-sm px-5 py-2.5 rounded-lg font-medium disabled:opacity-50"
            >
              {saving ? "Saving..." : "Set goal"}
            </button>
          </div>
          {goal && (
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setTargetDraft(String(goal.targetBooks));
              }}
              className="text-xs text-muted mt-3 underline"
            >
              Cancel
            </button>
          )}
        </form>
      )}

      {saved && (
        <p className="flex items-center gap-1.5 text-xs text-accent mt-3">
          <Check size={13} /> Goal saved
        </p>
      )}
    </div>
  );
}
