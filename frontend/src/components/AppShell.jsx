import { useState, useEffect } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  BookOpen,
  Compass,
  BarChart3,
  Target,
  Search,
  Flame,
} from "lucide-react";
import { useAuth } from "../lib/AuthContext.jsx";
import { api } from "../lib/api.js";

const NAV_ITEMS = [
  { to: "/app", label: "Shelves", icon: BookOpen, end: true },
  { to: "/app/discover", label: "Discover", icon: Compass },
  { to: "/app/stats", label: "Stats", icon: BarChart3 },
  { to: "/app/goals", label: "Goal", icon: Target },
];

// Wraps every page inside /app: sidebar nav on desktop (collapsing to a
// bottom tab bar on mobile), plus the Cmd+K trigger. The actual palette
// UI is a separate component (CommandPalette) so this stays focused on
// layout/navigation only.
export default function AppShell({ children, onOpenPalette }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [streak, setStreak] = useState(null);

  useEffect(() => {
    api.stats
      .streak()
      .then((res) => setStreak(res.currentStreak))
      .catch(() => setStreak(null)); // fail quietly — a missing streak shouldn't break the sidebar
  }, []);

  return (
    <div className="h-screen flex flex-col md:flex-row overflow-hidden">
      {/* Desktop sidebar — sticky so it stays in place while page content scrolls */}
      <aside className="hidden md:flex md:w-56 md:flex-col md:h-screen md:sticky md:top-0 bg-sidebar text-white px-4 py-6 shrink-0">
        <p className="font-display font-bold text-base mb-8 px-2">
          B4R Library
        </p>

        <nav className="flex flex-col gap-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-2.5 py-2 rounded-md text-sm transition-colors ${
                  isActive
                    ? "text-white border-l-2 border-accent bg-white/5"
                    : "text-white/60 hover:text-white/90 border-l-2 border-transparent"
                }`
              }
            >
              <Icon size={16} />
              {label}
            </NavLink>
          ))}
        </nav>

        <button
          onClick={onOpenPalette}
          className="mt-6 flex items-center gap-2 px-2.5 py-2 rounded-md bg-white/5 text-white/60 hover:text-white/90 text-xs"
        >
          <Search size={14} />
          Search or jump to...
          <span className="ml-auto opacity-60">⌘K</span>
        </button>

        <div className="mt-auto pt-6">
          {streak > 0 && (
            <div className="flex items-center gap-1.5 px-2 mb-3 text-xs text-white/70">
              <Flame size={13} className="text-accent" />
              {streak} day{streak === 1 ? "" : "s"} streak
            </div>
          )}
          <p className="text-xs text-white/50 px-2 mb-2 truncate">
            {user?.name}
          </p>
          <button
            onClick={() => {
              logout();
              navigate("/");
            }}
            className="text-xs text-white/50 hover:text-white/80 px-2 underline"
          >
            Log out
          </button>
        </div>
      </aside>

      {/* Main content — scrolls independently of the fixed sidebar */}
      <main className="flex-1 min-w-0 pb-16 md:pb-0 md:h-screen md:overflow-y-auto">
        {children}
      </main>

      {/* Mobile bottom tab bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-sidebar flex justify-around py-2 z-10">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 px-3 py-1 text-[10px] ${
                isActive ? "text-accent" : "text-white/60"
              }`
            }
          >
            <Icon size={18} />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
