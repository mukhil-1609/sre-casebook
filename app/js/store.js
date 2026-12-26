// Data from the local server, and everything calculated from it.
import { createContext, useContext } from "/app/vendor/preact-htm.js";

async function call(path, body) {
  let res;
  try {
    res = await fetch(path, body === undefined ? {} : {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body), keepalive: true,
    });
  } catch {
    throw new Error("The casebook server is not answering. Is `make serve` still running?");
  }
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  library: () => call("/api/library"),
  progress: () => call("/api/progress"),
  updateCase: (slug, change) => call(`/api/progress/cases/${slug}`, change),
  answer: (id, answer) => call(`/api/quiz/${id}/answer`, { answer }),
  mark: (id, covered, answer) => call(`/api/quiz/${id}/mark`, { covered, answer }),
};

export const Store = createContext(null);
export const useStore = () => useContext(Store);

export const STATUSES = [
  { id: "unread", label: "Unread" },
  { id: "reading", label: "Reading" },
  { id: "read", label: "Read" },
  { id: "lab-pending", label: "Lab pending" },
  { id: "lab-completed", label: "Lab completed" },
  { id: "mastered", label: "Mastered" },
];
export const statusLabel = (id) => STATUSES.find((s) => s.id === id).label;
export const KIND = { incident: "Incident", architecture: "Architecture decision", practice: "Practice" };
export const DIFFICULTY = { foundation: "Foundation", intermediate: "Intermediate", advanced: "Advanced" };
export const QUESTION_KIND = {
  "root-cause": "Root-cause analysis", scenario: "Scenario",
  architecture: "Architecture decision", reasoning: "Technical reasoning",
};
const PASS_MARK = 0.8;

/** Combine the library and the progress file into what the pages need. */
export function derive(library, progress) {
  const questionById = new Map(library.questions.map((q) => [q.id, q]));
  const cases = library.cases.map((c) => {
    const mine = progress.cases[c.slug] || {};
    // A status or note typed into a 1.0 page still counts until the app has its own.
    const status = mine.status || c.pageStatus;
    const results = c.questions.map((id) => progress.quiz[id]?.result);
    const correct = results.filter((r) => r === "correct").length;
    return {
      ...c, mine, status,
      isRead: !["unread", "reading"].includes(status),
      labDone: Boolean(mine.labCompletedOn) || status === "lab-completed",
      correct, answered: results.filter(Boolean).length,
      passed: c.questions.length > 0 && correct / c.questions.length >= PASS_MARK,
    };
  });
  const bySlug = new Map(cases.map((c) => [c.slug, c]));
  const themes = library.themes.map((t) => ({
    ...t, cases: cases.flatMap((c) => c.themes.filter((x) => x.slug === t.slug).map((x) => ({ case: c, note: x.note }))),
  }));
  const topicTitle = Object.fromEntries(library.topics.map((t) => [t.slug, t.title]));
  const labs = library.labs.map((l) => ({ ...l, case: bySlug.get(l.case) }));
  const steps = {
    read: [cases.filter((c) => c.isRead).length, cases.length],
    labs: [labs.filter((l) => l.case.labDone).length, labs.length],
    checks: [cases.filter((c) => c.passed).length, cases.length],
  };
  const [done, total] = Object.values(steps).reduce(([a, b], [x, y]) => [a + x, b + y], [0, 0]);
  return {
    library, progress, cases, bySlug, themes, topicTitle, labs, questionById, steps,
    overall: total ? Math.round((100 * done) / total) : 0,
    recent: cases.filter((c) => c.mine.lastStudied)
      .sort((a, b) => b.mine.lastStudied.localeCompare(a.mine.lastStudied)).slice(0, 5),
    next: recommend(cases),
  };
}

function recommend(cases) {
  const latest = (list) => [...list].sort((a, b) =>
    (b.mine.lastStudied || "").localeCompare(a.mine.lastStudied || ""))[0];
  const reading = latest(cases.filter((c) => c.status === "reading"));
  if (reading) return { case: reading, reason: "You started this one.", action: "Continue reading", to: `/cases/${reading.slug}` };
  const lab = latest(cases.filter((c) => c.hasLab && c.status === "lab-pending"));
  if (lab) return { case: lab, reason: "Its lab is still open.", action: "Open the lab", to: `/labs/${lab.slug}` };
  const unread = cases.find((c) => c.status === "unread");
  if (unread) {
    const previous = cases.filter((c) => c.isRead).at(-1);
    return {
      case: unread, action: "Start reading", to: `/cases/${unread.slug}`,
      reason: previous ? "Next in the study order." : "The first case in the study order.",
    };
  }
  const weak = cases.find((c) => !c.passed);
  if (weak) return { case: weak, reason: "You have read everything. This knowledge check is still open.", action: "Take the check", to: `/quiz?case=${weak.slug}` };
  return null;
}

export function formatDate(iso) {
  return new Date(`${iso}T00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
