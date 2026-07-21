import { Command } from "cmdk";
import { useNavigate } from "react-router-dom";
import { BookOpen, Compass, BarChart3, Target, LogOut } from "lucide-react";
import { useAuth } from "../lib/AuthContext.jsx";

export default function CommandPalette({ open, setOpen }) {
  const navigate = useNavigate();
  const { logout } = useAuth();

  function go(path) {
    navigate(path);
    setOpen(false);
  }

  return (
    <Command.Dialog
      open={open}
      onOpenChange={setOpen}
      label="Command menu"
      className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh] px-4"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40"
        onClick={() => setOpen(false)}
      />

      <div className="relative w-full max-w-lg bg-background rounded-xl shadow-2xl border border-border overflow-hidden">
        <Command.Input
          placeholder="Search or jump to..."
          className="w-full px-4 py-3.5 text-sm border-b border-border outline-none bg-transparent"
        />
        <Command.List className="max-h-80 overflow-y-auto p-2">
          <Command.Empty className="text-sm text-muted px-3 py-6 text-center">
            No results found.
          </Command.Empty>

          <Command.Group
            heading="Navigate"
            className="text-xs text-muted-2 px-2 py-1.5"
          >
            <Command.Item
              onSelect={() => go("/app")}
              className="flex items-center gap-2.5 px-3 py-2 rounded-md text-sm cursor-pointer data-[selected=true]:bg-surface"
            >
              <BookOpen size={15} /> Shelves
            </Command.Item>
            <Command.Item
              onSelect={() => go("/app/discover")}
              className="flex items-center gap-2.5 px-3 py-2 rounded-md text-sm cursor-pointer data-[selected=true]:bg-surface"
            >
              <Compass size={15} /> Discover
            </Command.Item>
            <Command.Item
              onSelect={() => go("/app/stats")}
              className="flex items-center gap-2.5 px-3 py-2 rounded-md text-sm cursor-pointer data-[selected=true]:bg-surface"
            >
              <BarChart3 size={15} /> Stats
            </Command.Item>
            <Command.Item
              onSelect={() => go("/app/goals")}
              className="flex items-center gap-2.5 px-3 py-2 rounded-md text-sm cursor-pointer data-[selected=true]:bg-surface"
            >
              <Target size={15} /> Goal
            </Command.Item>
          </Command.Group>

          <Command.Group
            heading="Account"
            className="text-xs text-muted-2 px-2 py-1.5 mt-1"
          >
            <Command.Item
              onSelect={() => {
                logout();
                navigate("/");
                setOpen(false);
              }}
              className="flex items-center gap-2.5 px-3 py-2 rounded-md text-sm cursor-pointer data-[selected=true]:bg-surface"
            >
              <LogOut size={15} /> Log out
            </Command.Item>
          </Command.Group>
        </Command.List>
      </div>
    </Command.Dialog>
  );
}
