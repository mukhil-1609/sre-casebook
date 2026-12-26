import { html, useEffect, useMemo, useRef, useState } from "/app/vendor/preact-htm.js";
import { PageHead } from "../components.js";
import { Markdown, inline } from "../markdown.js";
import { navigate } from "../router.js";
import { QUESTION_KIND, api, plural, useStore } from "../store.js";

const RESULT = { correct: "Correct", partial: "Partly", missed: "Missed" };
const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

/** The questions selected by the address, such as /quiz?case=... or /quiz?scope=missed. */
function select(data, query) {
  const all = data.library.questions;
  const result = (q) => data.progress.quiz[q.id]?.result;
  const slug = query.get("case"), theme = query.get("theme"), kind = query.get("kind"), scope = query.get("scope");
  if (slug) return { title: data.bySlug.get(slug)?.title, list: all.filter((q) => q.case === slug), ordered: true };
  if (theme) {
    const t = data.themes.find((x) => x.slug === theme);
    return { title: t?.title, list: all.filter((q) => t?.cases.some((c) => c.case.slug === q.case)) };
  }
  if (kind) return { title: QUESTION_KIND[kind], list: all.filter((q) => q.kind === kind) };
  if (scope === "missed") return { title: "Questions to revise", list: all.filter((q) => ["missed", "partial"].includes(result(q))) };
  if (scope === "read") return { title: "Cases you have read", list: all.filter((q) => data.bySlug.get(q.case)?.isRead) };
  if (scope === "cross") return { title: "Across all cases", list: all.filter((q) => !q.case), ordered: true };
  return null;
}

export function QuizPage({ query }) {
  const { data } = useStore();
  const chosen = select(data, query);
  return chosen ? html`<${Session} chosen=${chosen} />` : html`<${Start} />`;
}

function Start() {
  const { data } = useStore();
  const { library, progress, cases } = data;
  const count = (test) => library.questions.filter(test).length;
  const missed = count((q) => ["missed", "partial"].includes(progress.quiz[q.id]?.result));
  const read = count((q) => data.bySlug.get(q.case)?.isRead);
  const option = (to, title, n, text) => html`<li class="card"><h3>${n ? html`<a href=${to}>${title}</a>` : title}</h3><p>${text}</p><p class="hint">${plural(n, "question")}</p></li>`;
  return html`
    <${PageHead} title="Knowledge checks">One question at a time. You answer first, then see what a good answer contains.</${PageHead}>
    <ul class="quiz-options">
      ${option("/quiz?scope=read", "Cases you have read", read, read ? "A mix from everything you have studied." : "Available once you have marked a case as read.")}
      ${option("/quiz?scope=missed", "Questions to revise", missed, missed ? "What you missed or only partly answered." : "Questions you miss will collect here.")}
      ${option("/quiz?scope=cross", "Across all cases", count((q) => !q.case), "Compare decisions between companies. Best left until the end.")}
    </ul>
    <section aria-labelledby="by-case"><h2 id="by-case">By case study</h2>
      <ul class="quiz-cases">${cases.map((c) => html`<li><a href=${`/quiz?case=${c.slug}`}>${c.title}</a>
        <span class="ticks" role="img" aria-label=${`${c.correct} of ${c.questions.length} correct`}>${c.questions.map((id) => html`<i class=${progress.quiz[id]?.result || ""} />`)}</span>
        <span class="hint">${c.answered ? `${c.correct} of ${c.questions.length} correct` : "Not tried"}</span></li>`)}</ul></section>
    <section aria-labelledby="by-kind"><h2 id="by-kind">By kind of question</h2>
      <ul class="tags large">${Object.entries(QUESTION_KIND).map(([k, label]) => html`<li><a href=${`/quiz?kind=${k}`}>${label} (${count((q) => q.kind === k)})</a></li>`)}</ul></section>
    <section class="reading" aria-labelledby="deeper"><h2 id="deeper">For a real conversation</h2>
      <p>This page can grade multiple-choice questions. For written answers it can only look for key ideas, and you make the final judgement. If you want someone to challenge your reasoning, open this folder in Claude Code and say: “Quiz me on the last case I read.”</p>
      <p>For long-term memory, <a href="/anki/casebook.tsv" download>import the ${library.cards} flashcards into Anki</a>: choose File, then Import, and pick the downloaded file.</p></section>`;
}

function Session({ chosen }) {
  const { data } = useStore();
  // The list is fixed when the session starts. Answers must not reorder it.
  const [list, setList] = useState(() => (chosen.ordered ? chosen.list : shuffle(chosen.list)));
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState([]);
  useEffect(() => { document.title = "Knowledge check · SRE Casebook"; }, []);
  if (!list.length) return html`<${PageHead} title=${chosen.title || "Knowledge check"}>There are no questions here yet. <a href="/quiz">Choose something else</a>.</${PageHead}>`;

  if (index >= list.length) {
    const right = results.filter((r) => r.result === "correct").length;
    const again = results.filter((r) => r.result !== "correct");
    const restart = (questions) => { setList(questions); setResults([]); setIndex(0); };
    return html`<div class="reading">
      <${PageHead} title="Finished">${right} of ${results.length} correct in “${chosen.title}”.</${PageHead}>
      <ul class="summary">${results.map((r) => html`<li><span class=${`verdict ${r.result}`}>${RESULT[r.result]}</span>
        <div>${inline(r.question.prompt.split("\n")[0])}${r.question.case && html`<p><a href=${`/cases/${r.question.case}`}>${data.bySlug.get(r.question.case).title}</a></p>`}</div></li>`)}</ul>
      <p class="actions">${again.length > 0 && html`<button type="button" class="button primary" onClick=${() => restart(again.map((r) => r.question))}>Repeat the ${plural(again.length, "question")} you missed</button>`}
        <a class="button" href="/quiz">Choose another check</a></p></div>`;
  }
  const q = list[index];
  return html`<div class="reading quiz">
    <p class="crumb"><a href="/quiz">Knowledge checks</a></p>
    <header class="quiz-head"><h1>${chosen.title}</h1><p>Question ${index + 1} of ${list.length}</p></header>
    <div class="meter-track" aria-hidden="true"><div class="meter-fill" style=${`width:${(100 * index) / list.length}%`} /></div>
    <${Question} key=${`${q.id}-${index}`} q=${q} last=${index === list.length - 1}
      onDone=${(result) => { setResults([...results, { question: q, result }]); setIndex(index + 1); scrollTo(0, 0); }} />
  </div>`;
}

function Question({ q, last, onDone }) {
  const heading = useRef();
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  const next = last ? "See the summary" : "Next question";
  return html`<section class="question">
    <h2 ref=${heading} tabindex="-1" class="small-title">${QUESTION_KIND[q.kind]}</h2>
    <${Markdown} md=${q.prompt} class="prompt" />
    ${q.form === "choice" ? html`<${Choice} q=${q} next=${next} onDone=${onDone} />` : html`<${Open} q=${q} next=${next} onDone=${onDone} />`}
  </section>`;
}

function Choice({ q, next, onDone }) {
  const { setProgress, setNotice } = useStore();
  const order = useMemo(() => shuffle(q.options.map((_, i) => i)), []);
  const [picked, setPicked] = useState(null);
  const [outcome, setOutcome] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    if (picked === null || outcome) return;
    try {
      const out = await api.answer(q.id, picked);
      setOutcome(out);
      setProgress(out.progress);
      setNotice("");
    } catch (err) { setNotice(err.message); }
  };
  return html`<form onSubmit=${submit}>
    <fieldset class="options"><legend class="visually-hidden">Choose one answer</legend>
      ${order.map((i) => {
        const o = outcome?.options[i];
        const cls = o ? (o.correct ? "right" : i === picked ? "wrong" : "") : "";
        return html`<label class=${`option ${cls}`}>
          <input type="radio" name="answer" checked=${picked === i} disabled=${Boolean(outcome)} onChange=${() => setPicked(i)} />
          <span>${inline(q.options[i])}
            ${o && html`<span class="why">${o.correct ? html`<b>Right answer. </b>` : i === picked ? html`<b>Your choice. </b>` : ""}${inline(o.why)}</span>`}</span></label>`;
      })}
    </fieldset>
    ${outcome ? html`<div class="after-answer" role="status"><p class=${`verdict ${outcome.result}`}>${outcome.result === "correct" ? "Correct" : "Not quite. Compare the reasons above."}</p>
        <button type="button" class="button primary" onClick=${() => onDone(outcome.result)}>${next}</button></div>`
      : html`<button class="button primary" disabled=${picked === null}>Check my answer</button>`}
  </form>`;
}

function Open({ q, next, onDone }) {
  const { data, setProgress, setNotice } = useStore();
  const [text, setText] = useState("");
  const [outcome, setOutcome] = useState(null);
  const [covered, setCovered] = useState([]);
  const [copied, setCopied] = useState("");

  const check = async (answer) => {
    try {
      const out = await api.answer(q.id, answer);
      setOutcome(out);
      setCovered(out.points.map((p) => p.covered));
      setNotice("");
    } catch (err) { setNotice(err.message); }
  };
  const finish = async () => {
    try {
      const out = await api.mark(q.id, covered, text);
      setProgress(out.progress);
      onDone(out.result);
    } catch (err) { setNotice(`Your result was not saved. ${err.message}`); }
  };
  const copy = async () => {
    const about = q.case ? `the case study in cases/${q.case}/README.md` : "several case studies in this casebook";
    const prompt = `Act as my SRE mentor. This question (${q.id}) is about ${about}.\n\nQuestion: ${q.prompt}\n\nMy answer: ${text || "(I did not know.)"}\n\nTell me what is right, what is missing and what is wrong. Then ask me one follow-up question and wait for my answer.`;
    try { await navigator.clipboard.writeText(prompt); setCopied("Copied. Paste it into Claude Code."); } catch { setCopied("Your browser did not allow copying."); }
  };

  if (!outcome) {
    return html`<form onSubmit=${(e) => { e.preventDefault(); if (text.trim()) check(text); }}>
      <label class="visually-hidden" for="answer">Your answer</label>
      <textarea id="answer" rows="8" value=${text} onInput=${(e) => setText(e.target.value)} placeholder="Write your answer in a few sentences, as you would explain it to a colleague." />
      <p class="actions"><button class="button primary" disabled=${!text.trim()}>Check my answer</button>
        <button type="button" class="button" onClick=${() => check("")}>I don’t know</button></p>
    </form>`;
  }
  const n = covered.filter(Boolean).length;
  return html`<div class="after-open">
    ${text && html`<h3>Your answer</h3><p class="my-answer">${text}</p>`}
    <h3>What a good answer contains</h3>
    <p class="hint">The ticks are a guess, based on words in your answer. Correct them honestly: tick only what you really said.</p>
    <ul class="checklist points">${outcome.points.map((p, i) => html`<li><label>
      <input type="checkbox" checked=${covered[i]} onChange=${(e) => setCovered(covered.map((c, j) => (j === i ? e.target.checked : c)))} />
      <span>${inline(p.text)}</span></label></li>`)}</ul>
    <h3>A model answer</h3>
    <${Markdown} md=${outcome.model} />
    <p class="actions"><button type="button" class="button primary" onClick=${finish}>Save ${n} of ${covered.length} and continue</button>
      <button type="button" class="button" onClick=${copy}>Copy for Claude Code</button> <span class="hint" role="status">${copied}</span></p>
    <p class="hint">${next === "See the summary" ? "This is the last question." : ""}</p>
  </div>`;
}
