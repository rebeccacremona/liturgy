// Building the page's elements: el() and the small pieces made from it
// (the drawn ↗ arrow and book, ℣ and ℟, links and buttons that leave the app).

export const $ = (id) => document.getElementById(id);

export function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v; else if (k.startsWith("on")) e[k] = v; else e.setAttribute(k, v);
  }
  for (const k of kids.flat()) {
    if (k == null) continue;
    // A trailing " ↗" (opens elsewhere) becomes a drawn arrow, kept on the line with the last word.
    if (typeof k === "string" && k.endsWith(" ↗")) {
      const t = k.slice(0, -2), i = t.lastIndexOf(" ") + 1;
      e.append(t.slice(0, i), el("span", { class: "nowrap" }, t.slice(i), extArrow()));
    }
    else e.append(k);
  }
  return e;
}
// A small line drawing in the text's own color, hidden from screen readers (the link's label speaks for it).
function drawing(cls, viewBox, d, width) {
  const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"), path = document.createElementNS(NS, "path");
  for (const [k, v] of Object.entries({ class: cls, viewBox, "aria-hidden": "true", focusable: "false", fill: "none",
      stroke: "currentColor", "stroke-width": width, "stroke-linecap": "round", "stroke-linejoin": "round" })) svg.setAttribute(k, v);
  path.setAttribute("d", d);
  svg.append(path);
  return svg;
}
export const extArrow = () => drawing("ext", "0 0 10 10", "M2 8 8 2M3.6 2H8v4.4", "1.15");
// An open book: two pages from a spine.
const bookIcon = () => drawing("book", "0 0 24 24",
  "M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5v13", "1.4");

// ℣ and ℟, drawn (a letter with a stroke) so they look the same on every phone.
export const vr = (letter, name) => el("span", { class: "vr " + letter.toLowerCase(), role: "img", "aria-label": name }, letter);

// A two-line link that leaves the app.
export function optLink(href, source, what, aria, primary = false) {
  return el("a", { class: "btn opt" + (primary ? " primary" : ""), href, target: "_blank",
    rel: "noopener", "aria-label": aria + " (leaves this app)" },
    el("span", { class: "src" }, source), el("span", { class: "what" }, what));
}

// The small outlined book beside a recording: its words, on the publisher's site. Drawn, not
// written, so the recording gets the row's width; the label (and, on a computer, the tooltip) names it.
export const textButton = (href, what, where) => el("a", { class: "btn textbtn", href, target: "_blank", rel: "noopener",
  title: "Text", "aria-label": `Text of ${what} at ${where} (leaves this app)` }, bookIcon());

// Where a recording should be and is not yet (or not at all): a dashed gray outline the size
// of a recording's button, naming the source and why, that opens the publisher's page.
// status: { kind, text } from missingStatus; a problem (not just "not yet") is in red.
export function placeholder(slot, status) {
  return el("a", { class: "btn opt placeholder", href: slot.page, target: "_blank", rel: "noopener",
    "aria-label": `${slot.source}: ${status.text}. Publisher page (leaves this app)` },
    el("span", { class: "src" }, slot.source),
    el("span", { class: "what" }, el("span", { class: "status " + status.kind }, status.text), " · publisher page ↗"));
}
