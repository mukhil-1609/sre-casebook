import { html } from "/app/vendor/preact-htm.js";
import { NoteField, PageHead } from "../components.js";
import { Markdown, inline } from "../markdown.js";
import { DIFFICULTY, formatDate, useStore } from "../store.js";
import { NotFound } from "../main.js";

const state = (c) => (c.labDone ? "Lab completed" : c.status === "lab-pending" ? "Lab pending" : "Not started");

export function LabList() {
  const { data } = useStore();
  return html`
    <${PageHead} title="Labs">Reproduce a failure on your own machine, watch it, and prevent it.</${PageHead}>
    <div class="lab-list">${data.labs.map((l) => html`<article class="card lab-card">
      <p class="case-meta"><span>${l.time}</span><span>${DIFFICULTY[l.difficulty]}</span><span>${state(l.case)}</span></p>
      <h2><a href=${`/labs/${l.case.slug}`}>${l.title}</a></h2>
      <p>${l.lead}</p>
      <p class="hint">Belongs to <a href=${`/cases/${l.case.slug}`}>${l.case.title}</a>. Last tested ${l.tested}.</p>
    </article>`)}</div>
    ${data.library.labIdeas.length > 0 && html`<section aria-labelledby="ideas"><h2 id="ideas">Not built yet</h2>
      <p>Ideas for further labs. Ask Claude Code to build one, for example: “Build the Discord lab from the queue.”</p>
      <ul class="case-list ideas">${data.library.labIdeas.map((i) => html`<li><div>
        ${i.case && html`<a href=${`/cases/${i.case}`}>${data.bySlug.get(i.case).title}</a>`}<p>${inline(i.text)}</p></div></li>`)}</ul></section>`}`;
}

export function LabPage({ slug }) {
  const { data, update } = useStore();
  const lab = data.labs.find((l) => l.case.slug === slug);
  if (!lab) return html`<${NotFound} />`;
  const c = lab.case;
  return html`<div class="case-layout">
    <article class="case">
      <p class="crumb"><a href="/labs">Labs</a></p>
      <header class="case-header"><${PageHead} title=${lab.title}>${lab.lead}</${PageHead}>
        <p class="case-meta"><span>${lab.time}</span><span>${DIFFICULTY[lab.difficulty]}</span><span>Files in <code>${lab.path}</code></span></p>
        <p class="simulation"><strong>This is a simulation.</strong> Its numbers come from the lab, not from the real event. Tested ${lab.tested}.</p>
      </header>
      ${lab.sections.map((s) => html`<section aria-labelledby=${s.id}><h2 id=${s.id}>${s.title}</h2><${Markdown} md=${s.md} base=${slug} /></section>`)}
    </article>
    <aside class="case-aside" aria-label="Your progress">
      <div class="aside-status lab-status">
        <h2 class="small-title">${state(c)}${c.mine.labCompletedOn ? `, ${formatDate(c.mine.labCompletedOn)}` : ""}</h2>
        ${c.labDone
          ? html`<button type="button" class="button" onClick=${() => update(slug, { status: "lab-pending" })}>Mark as pending again</button>`
          : html`${c.status !== "lab-pending" && html`<button type="button" class="button" onClick=${() => update(slug, { status: "lab-pending" })}>Mark as pending</button>`}
            <button type="button" class="button primary" onClick=${() => update(slug, { status: "lab-completed" })}>Mark as completed</button>`}
        <p class="hint">This also sets the status of <a href=${`/cases/${slug}`}>the case study</a>.</p>
      </div>
      <${NoteField} slug=${slug} field="labNotes" label="Lab notes" hint="Your predictions, and what really happened" rows=${8} />
      <h2 class="small-title">Contents</h2>
      <ol class="toc">${lab.sections.map((s) => html`<li><a href=${`#${s.id}`}>${s.title}</a></li>`)}</ol>
    </aside>
  </div>`;
}
