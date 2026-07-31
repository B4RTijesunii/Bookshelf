import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

const scrollPositions = new Map(); // pathname -> scrollTop, lives for the tab session

// Saves and restores the scroll position of a scrollable container
// (the <main> content area, since AppShell scrolls independently of the
// window) keyed by the current route. Pass the ref of the scrollable
// element. Call once, high up — e.g. inside AppShell.
export function useScrollRestoration(scrollRef) {
  const location = useLocation();
  const currentPathRef = useRef(location.pathname);

  // Save scroll position continuously (throttled via rAF) so it's fresh
  // whenever we navigate away, not just on unmount.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    let ticking = false;
    function handleScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        scrollPositions.set(currentPathRef.current, el.scrollTop);
        ticking = false;
      });
    }

    el.addEventListener("scroll", handleScroll);
    return () => el.removeEventListener("scroll", handleScroll);
  }, [scrollRef]);

  // On route change, restore the saved position for the new route (or
  // reset to top for a route we've never visited).
  useEffect(() => {
    currentPathRef.current = location.pathname;
    const el = scrollRef.current;
    if (!el) return;

    const saved = scrollPositions.get(location.pathname) ?? 0;
    // Restoring immediately can race with content still rendering (e.g.
    // data still loading), so try again on the next frame too.
    el.scrollTop = saved;
    requestAnimationFrame(() => {
      el.scrollTop = saved;
    });
  }, [location.pathname, scrollRef]);
}
