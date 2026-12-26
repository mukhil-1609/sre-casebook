// A minimal history router: real URLs, so reload, back and bookmarks all work.
import { useEffect, useState } from "/app/vendor/preact-htm.js";

const listeners = new Set();
const current = () => ({ path: decodeURIComponent(location.pathname).replace(/(.)\/$/, "$1"), query: new URLSearchParams(location.search) });
const notify = () => listeners.forEach((f) => f(current()));

export function navigate(url, { replace = false } = {}) {
  const samePath = new URL(url, location.href).pathname === location.pathname;
  history[replace ? "replaceState" : "pushState"](null, "", url);
  notify();
  if (!samePath) {
    const target = location.hash && document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView(); else scrollTo(0, 0);
    document.getElementById("main")?.focus({ preventScroll: true });
  }
}

export function useRoute() {
  const [route, setRoute] = useState(current);
  useEffect(() => { listeners.add(setRoute); return () => listeners.delete(setRoute); }, []);
  return route;
}

addEventListener("popstate", notify);
addEventListener("click", (e) => {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest?.("a[href]");
  if (!a || a.target || a.hasAttribute("download") || a.origin !== location.origin) return;
  if (a.getAttribute("href").startsWith("#")) return;
  e.preventDefault();
  navigate(a.href);
});
