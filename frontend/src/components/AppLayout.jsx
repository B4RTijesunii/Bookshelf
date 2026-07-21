import { useState, useEffect } from "react";
import { Outlet } from "react-router-dom";
import AppShell from "./AppShell.jsx";
import CommandPalette from "./CommandPalette.jsx";

// Sits inside the /app protected route. Renders the sidebar shell around
// whichever child page is active (via Outlet), and owns the Cmd+K palette
// state + global keyboard listener so any page under /app can trigger it.
export default function AppLayout() {
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    function handleKeyDown(e) {
      const isCmdK = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k";
      if (isCmdK) {
        e.preventDefault();
        setPaletteOpen((open) => !open);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <>
      <AppShell onOpenPalette={() => setPaletteOpen(true)}>
        <Outlet />
      </AppShell>
      <CommandPalette open={paletteOpen} setOpen={setPaletteOpen} />
    </>
  );
}
