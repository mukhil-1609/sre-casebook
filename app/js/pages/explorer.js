import { html, useMemo, useState } from "/app/vendor/preact-htm.js";
import { CaseCard, PageHead } from "../components.js";
import { navigate } from "../router.js";
import { DIFFICULTY, KIND, STATUSES, plural, useStore } from "../store.js";

const unique = (list) => [...new Set(list)].sort((a, b) => String(a).localeCompare(String(b)));

export function CaseExplorer({ query }) {
  const { data } = useStore();
  const { cases, library, themes } = data;
  const q = query.get("q") || "";
  const sort = query.get("sort") || "order";

  const filters = [
    ["topic", "Topic", library.topics.filter((t) => cases.some((c) => c.topics.includes(t.slug))).map((t) => [t.slug, t.title]), (c, v) => c.topics.includes(v)],
    ["theme", "Theme", themes.map((t) => [t.slug, t.title]), (c, v) => c.themes.some((t) => t.slug === v)],
    ["tech", "Technology", unique(cases.flatMap((c) => c.technologies)).map((t) => [t, t]), (c, v) => c.technologies.includes(v)],
    ["org", "Company", unique(cases.map((c) => c.org)).map((o) => [o, o]), (c, v) => c.org === v],
    ["year", "Year", unique(cases.map((c) => c.year)).reverse().map((y) => [String(y), y]), (c, v) => String(c.year) === v],
    ["kind", "Kind", Object.entries(KIND), (c, v) => c.kind === v],
    ["difficulty", "Difficulty", Object.entries(DIFFICULTY), (c, v) => c.difficulty === v],
    ["status", "Status", STATUSES.map((s) => [s.id, s.label]), (c, v) => c.status === v],
  ];
  const active = filters.filter(([key]) => query.get(key));
  const [open, setOpen] = useState(false); // only matters on small screens

  const index = useMemo(() => cases.map((c) => ({
    head: [c.title, c.org, c.year, c.summary, c.problem, c.decision, c.takeaway, ...c.technologies,
      ...c.topics.map((t) => data.topicTitle[t]), ...c.themes.map((t) => themes.find((x) => x.slug === t.slug).title)].join(" ").toLowerCase(),
    sections: c.sections.map((s) => ({ id: s.id, title: s.title, text: `${s.title} ${s.md}`.toLowerCase() })),
  })), [library]);

  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const results = cases.map((c, i) => {
    const { head, sections } = index[i];
    if (!active.every(([key, , , test]) => test(c, query.get(key)))) return null;
    const all = `${head} ${sections.map((s) => s.text).join(" ")}`;
    if (!words.every((w) => all.includes(w))) return null;
    // Say where the words are, unless the card itself already shows them.
    const inHead = words.every((w) => head.includes(w));
    const missing = words.filter((w) => !head.includes(w));
    return { case: c, inHead, matches: inHead ? [] : sections.filter((s) => missing.some((w) => s.text.includes(w))).slice(0, 4) };
  }).filter(Boolean);
  results.sort((a, b) => (words.length ? b.inHead - a.inHead : 0) || {
    order: a.case.order - b.case.order,
    year: b.case.year - a.case.year,
    org: a.case.org.localeCompare(b.case.org),
  }[sort]);

  const set = (key, value) => {
    const next = new URLSearchParams(query);
    if (value) next.set(key, value); else next.delete(key);
    const s = next.toString();
    navigate(s ? `/cases?${s}` : "/cases", { replace: true });
  };

  return html`
    <${PageHead} title="Case studies">Filter by what you want to learn, or search the full text of every case.</${PageHead}>
    <div class=${open ? "filters open" : "filters"}>
      <label class="filter-search">Search
        <input type="search" value=${q} placeholder="For example: retries, sharding, rollback" onInput=${(e) => set("q", e.target.value)} /></label>
      <button type="button" class="button filter-toggle" aria-expanded=${open} onClick=${() => setOpen(!open)}>${open ? "Hide filters" : "Filters"}${active.length ? ` (${active.length} active)` : ""}</button>
      ${filters.map(([key, label, options]) => html`<label>${label}
        <select value=${query.get(key) || ""} onChange=${(e) => set(key, e.target.value)}>
          <option value="">All</option>
          ${options.map(([v, text]) => html`<option value=${v} selected=${v === query.get(key)}>${text}</option>`)}
        </select></label>`)}
      <label>Sort by
        <select value=${sort} onChange=${(e) => set("sort", e.target.value === "order" ? "" : e.target.value)}>
          <option value="order">Study order</option><option value="year">Newest first</option><option value="org">Company</option>
        </select></label>
    </div>
    <p class="result-count" role="status">${plural(results.length, "case study", "case studies")}
      ${(active.length > 0 || q) && html` <button type="button" class="link" onClick=${() => navigate("/cases", { replace: true })}>Clear all filters</button>`}</p>
    ${results.length ? html`<div class="case-grid">${results.map((r) => html`<${CaseCard} key=${r.case.slug} of=${r.case} matches=${r.matches} />`)}</div>`
      : html`<p class="empty">No case study matches. Remove a filter, or try a different word.</p>`}`;
}
