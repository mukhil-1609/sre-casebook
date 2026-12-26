// Markdown to HTML, plus the casebook's own conventions: evidence marks, links between
// pages, and Mermaid diagrams.
import { marked } from "/app/vendor/marked.js";
import { html, useEffect, useMemo, useRef } from "/app/vendor/preact-htm.js";

const MARKS = {
  "†": ["unverified", "Unverified: not confirmed in a source we could read"],
  "‡": ["secondary", "Secondary source: reported by others, not confirmed in the original"],
};
const escape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

/** Turn a relative link between Markdown files into a route of the app. */
function route(href) {
  if (/^([a-z]+:|#)/i.test(href)) return href;
  let m;
  if (/(^|\/)lab\/README\.md$/.test(href) && (m = href.match(/([a-z0-9-]+)\/lab\/README\.md$/))) return `/labs/${m[1]}`;
  if ((m = href.match(/([a-z0-9-]+)\/README\.md/))) return `/cases/${m[1]}`;
  if ((m = href.match(/themes\/([a-z0-9-]+)\.md/))) return `/themes/${m[1]}`;
  return href;
}

marked.use({
  renderer: {
    code({ text, lang }) {
      if (lang === "mermaid") {
        return `<figure class="diagram"><div class="diagram-canvas" data-source="${escape(text)}"></div>` +
          `<button type="button" class="diagram-zoom">Enlarge</button></figure>`;
      }
      return `<pre tabindex="0"><code>${escape(text)}</code></pre>`;
    },
    link({ href, tokens }) {
      const to = route(href);
      const outside = /^https?:/.test(to) ? ' target="_blank" rel="noopener"' : "";
      return `<a href="${escape(to)}"${outside}>${this.parser.parseInline(tokens)}</a>`;
    },
  },
});

function toHtml(md, base) {
  // Links to "../README.md" or "lab/README.md" only make sense relative to their page.
  const source = base ? md.replace(/\]\(lab\/README\.md\)/g, `](../${base}/lab/README.md)`)
    .replace(/\]\(\.\.\/README\.md\)/g, `](../${base}/README.md)`) : md;
  return marked.parse(source)
    .replace(/<table>/g, '<div class="table"><table>').replace(/<\/table>/g, "</table></div>")
    .replace(/[†‡]/g, (c) => `<sup class="mark ${MARKS[c][0]}"><abbr title="${MARKS[c][1]}">${c}</abbr></sup>`)
    .replace(/<blockquote>\s*<p><strong>Lab result/g, '<blockquote class="lab-result"><p><strong>Lab result');
}

let loading;
function loadMermaid() {
  loading ||= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "/app/vendor/mermaid.min.js";
    s.onload = () => resolve(window.mermaid);
    s.onerror = () => reject(new Error("mermaid did not load"));
    document.head.append(s);
  });
  return loading;
}

let count = 0;
async function draw(root) {
  const canvases = [...root.querySelectorAll(".diagram-canvas")];
  if (!canvases.length) return;
  const mermaid = await loadMermaid();
  await document.fonts.ready;
  const css = getComputedStyle(document.documentElement);
  const v = (name) => css.getPropertyValue(name).trim();
  mermaid.initialize({
    startOnLoad: false, theme: "base", securityLevel: "strict",
    flowchart: { nodeSpacing: 28, rankSpacing: 34, padding: 11, minNodeWidth: 40, wrappingWidth: 190, useMaxWidth: true },
    sequence: { useMaxWidth: true, mirrorActors: false },
    themeVariables: {
      fontFamily: v("--font"), fontSize: "15px", background: v("--surface"),
      primaryColor: v("--node"), primaryTextColor: v("--ink"), primaryBorderColor: v("--node-line"),
      lineColor: v("--ink-2"), textColor: v("--ink"), edgeLabelBackground: v("--surface"),
      clusterBkg: v("--bg"), clusterBorder: v("--line"), titleColor: v("--ink-2"),
      actorBkg: v("--node"), actorBorder: v("--node-line"), actorTextColor: v("--ink"), actorLineColor: v("--line"),
      signalColor: v("--ink-2"), signalTextColor: v("--ink"), labelBoxBkgColor: v("--node"),
      labelBoxBorderColor: v("--node-line"), labelTextColor: v("--ink"), loopTextColor: v("--ink"),
      noteBkgColor: v("--accent-soft"), noteBorderColor: v("--accent"), noteTextColor: v("--ink"),
    },
  });
  for (const el of canvases) {
    try {
      const { svg } = await mermaid.render(`diagram-${++count}`, el.dataset.source);
      el.innerHTML = svg;
    } catch (e) {
      el.innerHTML = `<pre><code>${escape(el.dataset.source)}</code></pre>`;
      console.error("Diagram could not be drawn", e);
    }
  }
}

function zoom(e) {
  const button = e.target.closest(".diagram-zoom");
  if (!button) return;
  const dialog = document.createElement("dialog");
  dialog.className = "diagram-dialog";
  dialog.innerHTML = '<form method="dialog"><button class="button">Close</button></form><div class="diagram-large"></div>';
  dialog.querySelector(".diagram-large").innerHTML = button.parentElement.querySelector(".diagram-canvas").innerHTML;
  dialog.addEventListener("close", () => { dialog.remove(); button.focus(); });
  dialog.addEventListener("click", (ev) => { if (ev.target === dialog) dialog.close(); });
  document.body.append(dialog);
  dialog.showModal();
}

/** Render a block of Markdown. `base` is the case it belongs to, for its relative links. */
export function Markdown({ md, base, class: cls = "" }) {
  const ref = useRef();
  const markup = useMemo(() => toHtml(md, base), [md, base]);
  useEffect(() => {
    const redraw = () => draw(ref.current);
    redraw();
    addEventListener("casebook-theme", redraw);
    return () => removeEventListener("casebook-theme", redraw);
  }, [markup]);
  return html`<div ref=${ref} class=${`prose ${cls}`} onClick=${zoom} dangerouslySetInnerHTML=${{ __html: markup }} />`;
}

export const inline = (md) => html`<span dangerouslySetInnerHTML=${{ __html: toHtml(md).replace(/^<p>|<\/p>\s*$/g, "") }} />`;
