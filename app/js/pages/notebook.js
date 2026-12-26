import { html, useState } from "/app/vendor/preact-htm.js";
import { Dial, PageHead } from "../components.js";
import { formatDate, plural, useStore } from "../store.js";

const FIELDS = [["notes", "Notes"], ["takeaways", "Key takeaways"], ["questions", "Questions I still have"],
  ["applications", "Where I can apply this"], ["labNotes", "Lab notes"]];

export function Notebook() {
  const { data } = useStore();
  const [show, setShow] = useState("all");
  const fields = FIELDS.filter(([f]) => show === "all" || f === show);
  const entries = data.cases.map((c) => ({ case: c, notes: fields.filter(([f]) => c.mine[f]?.trim()) })).filter((e) => e.notes.length);
  return html`
    <${PageHead} title="Notebook">Everything you have written, in one place. To edit a note, open its case.</${PageHead}>
    <div class="filters"><label>Show
      <select value=${show} onChange=${(e) => setShow(e.target.value)}><option value="all">Everything</option>
        ${FIELDS.map(([f, label]) => html`<option value=${f}>${label}</option>`)}</select></label></div>
    ${entries.length ? html`<p class="result-count">${plural(entries.length, "case")} with notes</p>
      <div class="reading">${entries.map(({ case: c, notes }) => html`<section class="notebook-entry">
        <h2><${Dial} status=${c.status} size=${20} /> <a href=${`/cases/${c.slug}`}>${c.title}</a></h2>
        ${c.mine.lastStudied && html`<p class="hint">Last studied ${formatDate(c.mine.lastStudied)}</p>`}
        ${notes.map(([f, label]) => html`<h3>${label}</h3><p class="note-text">${c.mine[f]}</p>`)}
      </section>`)}</div>`
    : html`<p class="empty">No notes here yet. Open a <a href="/cases">case study</a> and choose “My notes” next to the text.</p>`}
    <p class="hint">Your notes and progress are saved in <code>progress/progress.json</code> inside the casebook folder. Commit that file to keep a history.</p>`;
}
