import { html, useEffect, useState } from "/app/vendor/preact-htm.js";
import { CaseList, CaseMeta, Dial, NoteField, StatusSelect } from "../components.js";
import { Markdown, inline } from "../markdown.js";
import { KIND, plural, useStore } from "../store.js";
import { NotFound } from "../main.js";

const CHECK_SECTION = "would-this-hit-us";
const ANALYSIS = { "trade-offs-and-alternatives": 1, "what-to-learn-from-this": 1, "would-this-hit-us": 1 };

/** The "Would this hit us?" questions, as a checklist that remembers what you ticked. */
function Checklist({ of, md }) {
  const { update } = useStore();
  const done = new Set(of.mine.checks || []);
  const items = [...md.matchAll(/^- \[ \] (.+)$/gm)].map((m) => m[1]);
  return html`<p class="hint">Tick a question once you have found the answer for your own systems, and write it down in your notes.</p>
    <ul class="checklist">${items.map((text) => html`<li><label>
      <input type="checkbox" checked=${done.has(text)} onChange=${(e) => update(of.slug, { checks: { [text]: e.target.checked } })} />
      <span>${inline(text)}</span></label></li>`)}</ul>`;
}

function useActiveSection(ids) {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    const onScroll = () => {
      const passed = ids.filter((id) => (document.getElementById(id)?.getBoundingClientRect().top ?? 1e9) < 140);
      setActive(passed.at(-1) || ids[0]);
    };
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    return () => removeEventListener("scroll", onScroll);
  }, []);
  return active;
}

function Aside({ of, sections }) {
  const { update } = useStore();
  const [tab, setTab] = useState("contents");
  const active = useActiveSection(sections.map((s) => s.id));
  return html`<aside class="case-aside" aria-label="Your progress">
    <div class="aside-status">
      <label for="status">Your status</label>
      <${StatusSelect} of=${of} id="status" />
      <label for="last-studied">Last studied</label>
      <input id="last-studied" type="date" value=${of.mine.lastStudied || ""}
        onChange=${(e) => e.target.value && update(of.slug, { lastStudied: e.target.value })} />
    </div>
    <div class="tabs" role="tablist" aria-label="Contents or notes">
      ${[["contents", "Contents"], ["notes", "My notes"]].map(([id, label]) => html`<button type="button" role="tab" id=${`tab-${id}`}
        aria-selected=${tab === id} aria-controls=${`panel-${id}`} onClick=${() => setTab(id)}>${label}</button>`)}
    </div>
    <div role="tabpanel" id="panel-contents" aria-labelledby="tab-contents" hidden=${tab !== "contents"}>
      <ol class="toc">${sections.map((s) => html`<li><a href=${`#${s.id}`} aria-current=${active === s.id ? "true" : null}>${s.title}</a></li>`)}</ol>
    </div>
    <div role="tabpanel" id="panel-notes" aria-labelledby="tab-notes" hidden=${tab !== "notes"}>
      <${NoteField} slug=${of.slug} field="notes" label="Notes" hint="Anything you want to remember" rows=${5} />
      <${NoteField} slug=${of.slug} field="takeaways" label="Key takeaways" hint="In your own words" />
      <${NoteField} slug=${of.slug} field="questions" label="Questions I still have" hint="Bring these to Claude Code" />
      <${NoteField} slug=${of.slug} field="applications" label="Where I can apply this" hint="A system, a pipeline or a ticket" />
      ${of.pageNotes && html`<div class="page-notes"><h3>Notes in the Markdown file</h3><${Markdown} md=${of.pageNotes} /></div>`}
    </div>
  </aside>`;
}

function Evidence({ of }) {
  const originals = of.sources.filter((s) => s.type === "original" && s.access === "read in full").length;
  return html`<details class="evidence">
    <summary><span>${originals ? `Checked against ${plural(originals, "original source")}` : "Checked against a secondary source only"}</span>
      ${of.secondary > 0 && html`<span><b class="mark secondary">‡</b> ${plural(of.secondary, "detail")} from secondary sources</span>`}
      ${of.unverified > 0 && html`<span><b class="mark unverified">†</b> ${plural(of.unverified, "unverified detail")}</span>`}
    </summary>
    <${Markdown} md=${of.evidence} base=${of.slug} />
    <p><b class="mark secondary">‡</b> Reported by others, not confirmed in the original. <b class="mark unverified">†</b> Not confirmed in any source we could read. ${originals ? "Everything else was found in an original source." : "The original could not be opened."} Text called “our reading”, “ours” or “analysis” is the casebook’s own reasoning.</p>
  </details>`;
}

export function CasePage({ slug }) {
  const { data, update } = useStore();
  const of = data.bySlug.get(slug);
  useEffect(() => { document.title = `${of ? of.title : "Not found"} · SRE Casebook`; }, [of?.title]);
  if (!of) return html`<${NotFound} />`;
  const sections = [...of.sections, { id: "sources", title: "Sources and further reading" }];
  const i = data.cases.indexOf(of);
  const [before, after] = [data.cases[i - 1], data.cases[i + 1]];
  const theme = (s) => data.themes.find((t) => t.slug === s).title;

  return html`<div class="case-layout">
    <article class="case">
      <header class="case-header">
        <p class="kind">${KIND[of.kind]}</p>
        <h1>${of.title}</h1>
        <${CaseMeta} of=${of} />
        <p class="case-lead">${of.summary}</p>
        <dl class="glance">
          <div><dt>The problem</dt><dd>${of.problem}</dd></div>
          <div><dt>${of.kind === "incident" ? "The design choice behind it" : "The decision"}</dt><dd>${of.decision}</dd></div>
          <div><dt>The lesson</dt><dd>${of.takeaway}</dd></div>
        </dl>
        <p class="tech"><span>Technologies</span> ${of.technologies.map((t, n) => html`${n > 0 && ", "}<a href=${`/cases?tech=${encodeURIComponent(t)}`}>${t}</a>`)}</p>
        <${Evidence} of=${of} />
        ${of.status === "unread" && html`<p><button type="button" class="button primary" onClick=${() => update(of.slug, { status: "reading" })}>Start reading</button></p>`}
      </header>

      ${of.sections.map((s) => html`<section key=${s.id} aria-labelledby=${s.id}>
        <h2 id=${s.id}>${s.title}</h2>
        ${ANALYSIS[s.id] && html`<p class="analysis-label">Analysis by this casebook</p>`}
        ${s.id === CHECK_SECTION ? html`<${Checklist} of=${of} md=${s.md} />` : html`<${Markdown} md=${s.md} base=${of.slug} />`}
      </section>`)}

      <section aria-labelledby="sources">
        <h2 id="sources">Sources and further reading</h2>
        <ul class="sources">${of.sources.map((s) => html`<li>
          <span class=${`source-type ${s.type}`}>${s.type === "original" ? "Original" : s.type === "code" ? "Code" : "Secondary"}</span>
          <div><a href=${s.url} target="_blank" rel="noopener">${s.title}</a>
          <p>${s.note && html`${inline(s.note)} `}<span class="access">${s.access[0].toUpperCase() + s.access.slice(1)}.</span></p></div></li>`)}</ul>
      </section>

      <section class="case-next" aria-labelledby="after-reading">
        <h2 id="after-reading">After reading</h2>
        <div class="after-grid">
          <div class="card">
            <h3>Check your understanding</h3>
            <p>${plural(of.questions.length, "question")}, one at a time. ${of.answered ? `${of.correct} answered correctly so far.` : "You have not tried them yet."}</p>
            <a class="button" href=${`/quiz?case=${of.slug}`}>Take the knowledge check</a>
          </div>
          <div class="card">
            <h3>${of.hasLab ? "Do the lab" : "Lab"}</h3>
            <p>${of.hasLab ? (of.labDone ? "You have completed this lab." : "Reproduce the failure on your own machine, then prevent it.") : "Nobody has built a lab for this case yet."}</p>
            ${of.hasLab && html`<a class="button" href=${`/labs/${of.slug}`}>Open the lab</a>`}
          </div>
          <div class="card">
            <h3>Remember it</h3>
            <p>${plural(of.cards, "flashcard")} for this case in the Anki deck, tagged <code>case::${of.slug}</code>.</p>
            <a class="button" href="/anki/casebook.tsv" download>Download the deck</a>
          </div>
        </div>
        <h3>Themes in this case</h3>
        <ul class="theme-notes">${of.themes.map((t) => html`<li><a href=${`/themes/${t.slug}`}>${theme(t.slug)}</a><p>${inline(t.note)}</p></li>`)}</ul>
        <h3>Related cases</h3>
        <${CaseList} items=${of.related.map((r) => ({ case: data.bySlug.get(r.slug), note: r.note }))} />
      </section>

      <nav class="pager" aria-label="Other cases">
        ${before ? html`<a href=${`/cases/${before.slug}`}><span>Previous</span>${before.title}</a>` : html`<span />`}
        ${after && html`<a class="after" href=${`/cases/${after.slug}`}><span>Next</span>${after.title}</a>`}
      </nav>
    </article>
    <${Aside} of=${of} sections=${sections} />
  </div>`;
}
