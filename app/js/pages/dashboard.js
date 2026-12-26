import { html } from "/app/vendor/preact-htm.js";
import { CaseMeta, Dial, Meter, PageHead } from "../components.js";
import { STATUSES, formatDate, plural, statusLabel, useStore } from "../store.js";

export function Dashboard() {
  const { data } = useStore();
  const { cases, themes, labs, library, steps, overall, recent, next } = data;
  const facts = [
    [cases.length, "case studies", "/cases"], [themes.length, "themes", "/themes"],
    [labs.length, labs.length === 1 ? "hands-on lab" : "hands-on labs", "/labs"],
    [library.questions.length, "questions", "/quiz"],
  ];
  const topics = library.topics.map((t) => ({ ...t, n: cases.filter((c) => c.topics.includes(t.slug)).length }))
    .sort((a, b) => b.n - a.n);
  const most = Math.max(...topics.map((t) => t.n), 1);

  return html`
    <${PageHead} title="Dashboard" />
    <div class="dash-top">
      <section class="card next" aria-labelledby="next-title">
        ${next ? html`
          <h2 id="next-title" class="small-title">Study next</h2>
          <${CaseMeta} of=${next.case} />
          <p class="next-title"><a href=${`/cases/${next.case.slug}`}>${next.case.title}</a></p>
          <p>${next.case.summary}</p>
          <p class="next-action"><a class="button primary" href=${next.to}>${next.action}</a><span>${next.reason}</span></p>`
        : html`<h2 id="next-title">You have finished everything</h2>
          <p>Every case is read and every knowledge check is passed. Try the <a href="/quiz?scope=cross">questions across all cases</a>, or add a case from <code>QUEUE.md</code>.</p>`}
      </section>
      <section class="card progress" aria-labelledby="progress-title">
        <h2 id="progress-title" class="small-title">Overall progress</h2>
        <p class="hero-number">${overall}%</p>
        <${Meter} label="Cases read" done=${steps.read[0]} total=${steps.read[1]} />
        <${Meter} label="Labs completed" done=${steps.labs[0]} total=${steps.labs[1]} />
        <${Meter} label="Knowledge checks passed" done=${steps.checks[0]} total=${steps.checks[1]}
          note="A check is passed when 80% of its questions are answered correctly." />
      </section>
    </div>

    <ul class="facts">${facts.map(([n, label, to]) => html`<li><a href=${to}><strong>${n}</strong> ${label}</a></li>`)}
      <li><a href="/anki/casebook.tsv" download><strong>${library.cards}</strong> Anki cards to import</a></li></ul>

    <section aria-labelledby="path-title">
      <div class="section-head"><h2 id="path-title">Study path</h2>
        <p>${plural(steps.read[0], "case")} completed, ${steps.read[1] - steps.read[0]} pending</p></div>
      <ol class="path">${cases.map((c) => html`<li class=${c.isRead ? "done" : ""}>
        <${Dial} status=${c.status} size=${20} />
        <div><a href=${`/cases/${c.slug}`}>${c.title}</a>
          <p>${[statusLabel(c.status), c.hasLab && !c.status.startsWith("lab-") && (c.labDone ? "Lab done" : "Has a lab"), c.answered > 0 && `${c.correct} of ${c.questions.length} questions correct`].filter(Boolean).join(" · ")}</p></div>
      </li>`)}</ol>
      <ul class="legend" aria-label="Status symbols">${STATUSES.map((s) => html`<li><${Dial} status=${s.id} label=${false} size=${16} />${s.label}</li>`)}</ul>
    </section>

    <div class="dash-bottom">
      <section aria-labelledby="recent-title">
        <h2 id="recent-title">Recently studied</h2>
        ${recent.length ? html`<ul class="case-list">${recent.map((c) => html`<li><${Dial} status=${c.status} />
            <div><a href=${`/cases/${c.slug}`}>${c.title}</a><p>${formatDate(c.mine.lastStudied)}</p></div></li>`)}</ul>`
          : html`<p class="empty">Nothing yet. Cases appear here once you change their status, take notes or answer a question.</p>`}
      </section>
      <section aria-labelledby="topics-title">
        <h2 id="topics-title">Topics covered</h2>
        <ul class="bars">${topics.map((t) => html`<li>
          <a href=${t.n ? `/cases?topic=${t.slug}` : null}>${t.title}</a>
          <span class="bar"><span style=${`width:${(100 * t.n) / most}%`} /></span>
          <span class="bar-value">${t.n || "none yet"}</span></li>`)}</ul>
        <p class="hint">Number of cases per topic. A case can count for several.</p>
      </section>
    </div>`;
}
