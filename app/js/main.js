import { html, render, useCallback, useEffect, useMemo, useState } from "/app/vendor/preact-htm.js";
import { Store, api, derive } from "./store.js";
import { navigate, useRoute } from "./router.js";
import { Dashboard } from "./pages/dashboard.js";
import { CaseExplorer } from "./pages/explorer.js";
import { CasePage } from "./pages/case.js";
import { ThemeList, ThemePage } from "./pages/themes.js";
import { LabList, LabPage } from "./pages/labs.js";
import { QuizPage } from "./pages/quiz.js";
import { Notebook } from "./pages/notebook.js";
import { PageHead } from "./components.js";

const NAV = [["/", "Dashboard"], ["/cases", "Case studies"], ["/themes", "Themes"], ["/labs", "Labs"],
  ["/quiz", "Knowledge checks"], ["/notebook", "Notebook"]];

function page({ path, query }) {
  const [, section, id] = path.split("/");
  if (path === "/") return html`<${Dashboard} />`;
  if (path === "/cases") return html`<${CaseExplorer} query=${query} />`;
  if (section === "cases") return html`<${CasePage} key=${id} slug=${id} />`;
  if (path === "/themes") return html`<${ThemeList} />`;
  if (section === "themes") return html`<${ThemePage} key=${id} slug=${id} />`;
  if (path === "/labs") return html`<${LabList} />`;
  if (section === "labs") return html`<${LabPage} key=${id} slug=${id} />`;
  if (path === "/quiz") return html`<${QuizPage} key=${query.toString()} query=${query} />`;
  if (path === "/notebook") return html`<${Notebook} />`;
  return html`<${NotFound} />`;
}

export const NotFound = () => html`<${PageHead} title="Page not found">
  Nothing lives at this address. <a href="/cases">Browse the case studies</a>.</${PageHead}>`;

function ThemeToggle() {
  const system = () => (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const [mode, setMode] = useState(document.documentElement.dataset.theme || system());
  const flip = () => {
    const next = mode === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("casebook-theme", next); } catch { /* storage is blocked */ }
    setMode(next);
    dispatchEvent(new Event("casebook-theme"));
  };
  return html`<button type="button" class="theme-toggle" onClick=${flip}>${mode === "dark" ? "Light theme" : "Dark theme"}</button>`;
}

function Sidebar({ path }) {
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.("input, textarea, select, dialog")) return;
      e.preventDefault();
      setOpen(true);
      document.getElementById("search")?.focus();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);
  const active = (to) => (to === "/" ? path === "/" : path === to || path.startsWith(`${to}/`));
  return html`<header class="sidebar">
    <a class="brand" href="/"><img src="/app/icon.svg" alt="" width="26" height="26" />SRE Casebook</a>
    <button type="button" class="menu-button" aria-expanded=${open} aria-controls="menu" onClick=${() => setOpen(!open)}>Menu</button>
    <div id="menu" class=${open ? "menu open" : "menu"}>
      <form role="search" onSubmit=${(e) => {
        e.preventDefault();
        const q = e.target.elements.q.value.trim();
        navigate(q ? `/cases?q=${encodeURIComponent(q)}` : "/cases");
        e.target.reset();
      }}>
        <input id="search" name="q" type="search" placeholder="Search all cases" aria-label="Search all cases" title="Press / to search" />
      </form>
      <nav aria-label="Main">${NAV.map(([to, label]) => html`<a href=${to} aria-current=${active(to) ? "page" : null}>${label}</a>`)}</nav>
      <${ThemeToggle} />
    </div>
  </header>`;
}

function App() {
  const route = useRoute();
  const [library, setLibrary] = useState(null);
  const [progress, setProgress] = useState(null);
  const [fatal, setFatal] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    Promise.all([api.library(), api.progress()])
      .then(([l, p]) => { setLibrary(l); setProgress(p); })
      .catch((e) => setFatal(e.message));
  }, []);

  const update = useCallback(async (slug, change) => {
    try {
      setProgress(await api.updateCase(slug, change));
      setNotice("");
    } catch (e) {
      setNotice(`That was not saved. ${e.message}`);
    }
  }, []);
  const data = useMemo(() => library && progress && derive(library, progress), [library, progress]);
  const store = useMemo(() => ({ data, update, setProgress, setNotice }), [data, update]);

  if (fatal) return html`<div class="boot"><h1>The casebook could not start</h1><pre>${fatal}</pre></div>`;
  if (!data) return html`<p class="boot">Loading the casebook…</p>`;
  return html`<${Store.Provider} value=${store}>
    <a class="skip" href="#main">Skip to content</a>
    <${Sidebar} path=${route.path} />
    <main id="main" tabindex="-1">
      ${library.problems.length > 0 && html`<details class="notice problems"><summary>Some content has errors and may be hidden. The rest works normally.</summary>
        <ul>${library.problems.slice(0, 12).map((p) => html`<li>${p}</li>`)}</ul><p>Run <code>make check</code> after fixing it, then reload this page.</p></details>`}
      ${notice && html`<p class="notice" role="alert">${notice} <button type="button" class="link" onClick=${() => setNotice("")}>Dismiss</button></p>`}
      ${page(route)}
    </main>
  </${Store.Provider}>`;
}

render(html`<${App} />`, document.getElementById("app"));
