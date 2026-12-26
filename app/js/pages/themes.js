import { html } from "/app/vendor/preact-htm.js";
import { CaseList, PageHead } from "../components.js";
import { Markdown } from "../markdown.js";
import { plural, useStore } from "../store.js";
import { NotFound } from "../main.js";

export function ThemeList() {
  const { data } = useStore();
  return html`
    <${PageHead} title="Themes">The same few ideas keep coming back. Follow one of them through several companies.</${PageHead}>
    <div class="theme-grid">${data.themes.map((t) => html`<article class="card theme-card">
      <h2><a href=${`/themes/${t.slug}`}>${t.title}</a></h2>
      <p>${t.principle}</p>
      <p class="theme-orgs">${[...new Set(t.cases.map((c) => c.case.org))].join(", ")}</p>
      <p class="hint">${plural(t.cases.length, "case")}, ${t.cases.filter((c) => c.case.isRead).length} read</p>
    </article>`)}</div>`;
}

export function ThemePage({ slug }) {
  const { data } = useStore();
  const t = data.themes.find((x) => x.slug === slug);
  if (!t) return html`<${NotFound} />`;
  const labs = data.labs.filter((l) => t.cases.some((c) => c.case === l.case));
  const [questions, rest] = [t.sections.filter((s) => s.id === "questions-to-think-about"), t.sections.filter((s) => s.id !== "questions-to-think-about")];
  const section = (s) => html`<section aria-labelledby=${s.id}><h2 id=${s.id}>${s.title}</h2><${Markdown} md=${s.md} /></section>`;
  return html`<article class="reading">
    <p class="crumb"><a href="/themes">Themes</a></p>
    <${PageHead} title=${t.title}>${t.principle}</${PageHead}>
    <${Markdown} md=${t.lead} />
    ${rest.map(section)}
    <section aria-labelledby="where"><h2 id="where">Where it shows up</h2><${CaseList} items=${t.cases} /></section>
    ${labs.length > 0 && html`<section aria-labelledby="labs"><h2 id="labs">Try it</h2>
      <ul class="plain">${labs.map((l) => html`<li><a href=${`/labs/${l.case.slug}`}>${l.title}</a> (${l.time})</li>`)}</ul></section>`}
    ${questions.map(section)}
    <p><a class="button" href=${`/quiz?theme=${t.slug}`}>Practise questions from these cases</a></p>
  </article>`;
}
