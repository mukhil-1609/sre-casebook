// Shared pieces of the interface.
import { html, useEffect, useRef, useState } from "/app/vendor/preact-htm.js";
import { DIFFICULTY, STATUSES, api, plural, statusLabel, useStore } from "./store.js";

const FILL = { unread: 0, reading: 0.25, read: 0.5, "lab-pending": 0.5, "lab-completed": 0.75, mastered: 1 };

/** The progress dial used everywhere a case's status is shown. */
export function Dial({ status, size = 18, label = true }) {
  const f = FILL[status];
  const angle = 2 * Math.PI * f;
  const end = `${10 + 6 * Math.sin(angle)} ${10 - 6 * Math.cos(angle)}`;
  return html`<svg class=${`dial dial-${status}`} width=${size} height=${size} viewBox="0 0 20 20"
      role=${label ? "img" : null} aria-label=${label ? statusLabel(status) : null} aria-hidden=${label ? null : "true"}>
    ${label && html`<title>${statusLabel(status)}</title>`}
    <circle class="dial-ring" cx="10" cy="10" r="8.5" stroke-dasharray=${status === "lab-pending" ? "3 2.4" : null} />
    ${f > 0 && f < 1 && html`<path class="dial-fill" d=${`M10 10V4A6 6 0 ${f > 0.5 ? 1 : 0} 1 ${end}Z`} />`}
    ${f === 1 && html`<circle class="dial-fill" cx="10" cy="10" r="8.5" /><path class="dial-tick" d="M6 10.4l2.8 2.8L14.2 7.4" />`}
  </svg>`;
}

export function StatusSelect({ of, id }) {
  const { update } = useStore();
  const options = STATUSES.filter((s) => of.hasLab || !s.id.startsWith("lab-"));
  return html`<div class="status-select">
    <${Dial} status=${of.status} size=${20} label=${false} />
    <select id=${id} aria-label="Learning status" value=${of.status}
        onChange=${(e) => update(of.slug, { status: e.target.value })}>
      ${options.map((s) => html`<option value=${s.id} selected=${s.id === of.status}>${s.label}</option>`)}
    </select>
  </div>`;
}

export function Meter({ label, done, total, note }) {
  const pct = total ? (100 * done) / total : 0;
  return html`<div class="meter">
    <div class="meter-head"><span>${label}</span><strong>${done} of ${total}</strong></div>
    <div class="meter-track" role="progressbar" aria-label=${label} aria-valuemin="0" aria-valuemax=${total} aria-valuenow=${done}>
      <div class="meter-fill" style=${`width:${pct}%`} />
    </div>
    ${note && html`<p class="meter-note">${note}</p>`}
  </div>`;
}

/** A text field that saves itself shortly after you stop typing, and when you leave it. */
export function NoteField({ slug, field, label, hint, rows = 4 }) {
  const { data, setProgress } = useStore();
  const saved = data.progress.cases[slug]?.[field] || "";
  const [text, setText] = useState(saved);
  const [state, setState] = useState("");
  const pending = useRef({ timer: 0, text: saved, saved });

  const save = async () => {
    const p = pending.current;
    clearTimeout(p.timer);
    if (p.text === p.saved) return;
    const sent = p.text;
    setState("Saving…");
    try {
      const progress = await api.updateCase(slug, { [field]: sent });
      p.saved = sent;
      setProgress(progress);
      setState("Saved");
    } catch (e) {
      setState(`Not saved. ${e.message}`);
    }
  };
  useEffect(() => {
    const flush = () => { if (document.visibilityState === "hidden") save(); };
    document.addEventListener("visibilitychange", flush);
    return () => { document.removeEventListener("visibilitychange", flush); save(); };
  }, []);

  const id = `${slug}-${field}`;
  return html`<div class="note-field">
    <div class="note-head"><label for=${id}>${label}</label><span class=${state.startsWith("Not") ? "save-state error" : "save-state"} role="status">${state}</span></div>
    <textarea id=${id} rows=${rows} placeholder=${hint} value=${text} onBlur=${save}
      onInput=${(e) => {
        const p = pending.current;
        p.text = e.target.value;
        setText(p.text);
        setState("");
        clearTimeout(p.timer);
        p.timer = setTimeout(save, 700);
      }} />
  </div>`;
}

export function CaseMeta({ of }) {
  const { data } = useStore();
  return html`<p class="case-meta">
    <span>${of.org}, ${of.year}</span>
    <span>${data.topicTitle[of.topics[0]]}</span>
    <span>${DIFFICULTY[of.difficulty]}</span>
    <span>${of.minutes} min read</span>
  </p>`;
}

export function CaseCard({ of, matches }) {
  const { data } = useStore();
  const theme = (slug) => data.themes.find((t) => t.slug === slug).title;
  return html`<article class="card case-card">
    <header>
      <${CaseMeta} of=${of} />
      <span class="case-status"><${Dial} status=${of.status} label=${false} />${statusLabel(of.status)}</span>
    </header>
    <h2><a href=${`/cases/${of.slug}`}>${of.title}</a></h2>
    <p class="case-summary">${of.summary}</p>
    <dl class="case-facts">
      <div><dt>Problem</dt><dd>${of.problem}</dd></div>
      <div><dt>${of.kind === "incident" ? "Design choice behind it" : "Main decision"}</dt><dd>${of.decision}</dd></div>
      <div><dt>Lesson</dt><dd>${of.takeaway}</dd></div>
    </dl>
    ${matches?.length > 0 && html`<p class="matches">Found in ${matches.map((s, i) => html`${i > 0 && ", "}<a href=${`/cases/${of.slug}#${s.id}`}>${s.title}</a>`)}</p>`}
    <footer>
      <ul class="tags" aria-label="Themes">${of.themes.map((t) => html`<li><a href=${`/themes/${t.slug}`}>${theme(t.slug)}</a></li>`)}</ul>
      <p class="case-extras">${[
        of.hasLab ? html`<a href=${`/labs/${of.slug}`}>Hands-on lab</a>` : "No lab yet",
        `${plural(of.sources.length, "source")}`,
        `${plural(of.related.length, "related case")}`,
      ].map((x) => html`<span>${x}</span>`)}</p>
    </footer>
  </article>`;
}

export function CaseList({ items }) {
  return html`<ul class="case-list">${items.map(({ case: c, note }) => html`<li>
    <${Dial} status=${c.status} />
    <div><a href=${`/cases/${c.slug}`}>${c.title}</a>${note && html`<p>${note}</p>`}</div>
  </li>`)}</ul>`;
}

export function PageHead({ title, children }) {
  useEffect(() => { document.title = `${title} · SRE Casebook`; }, [title]);
  return html`<header class="page-head"><h1>${title}</h1>${children && html`<div class="page-lead">${children}</div>`}</header>`;
}
