import { useState, useEffect, useRef } from "react";

// Like useState, but persists to sessionStorage under `key` — so state
// (search query/results, active filters, view toggles, etc.) survives a
// component unmounting and remounting within the same tab, e.g. when
// navigating to a book's detail page and pressing Back. Clears naturally
// when the tab closes, unlike localStorage.
export function useSessionState(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const stored = sessionStorage.getItem(key);
      return stored !== null ? JSON.parse(stored) : initialValue;
    } catch {
      return initialValue;
    }
  });

  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch {
      // sessionStorage can fail in rare cases (private browsing quirks,
      // storage full) — losing persistence here isn't worth crashing over.
    }
  }, [key, value]);

  return [value, setValue];
}
