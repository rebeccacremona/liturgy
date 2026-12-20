// Building the page's elements: el() and the small pieces made from it
// (the drawn ↗ arrow, ℣ and ℟, links and buttons that leave the app).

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
export function extArrow() {
  const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"), path = document.createElementNS(NS, "path");
  for (const [k, v] of Object.entries({ class: "ext", viewBox: "0 0 10 10", "aria-hidden": "true", fill: "none",
      stroke: "currentColor", "stroke-width": "1.15", "stroke-linecap": "round", "stroke-linejoin": "round" })) svg.setAttribute(k, v);
  path.setAttribute("d", "M2 8 8 2M3.6 2H8v4.4");
  svg.append(path);
  return svg;
}

// ℣ and ℟, drawn (a letter with a stroke) so they look the same on every phone.
export const vr = (letter, name) => el("span", { class: "vr " + letter.toLowerCase(), role: "img", "aria-label": name }, letter);

// A two-line link that leaves the app.
export function optLink(href, source, what, aria, primary = false) {
  return el("a", { class: "btn opt" + (primary ? " primary" : ""), href, target: "_blank",
    rel: "noopener", "aria-label": aria + " (leaves this app)" },
    el("span", { class: "src" }, source), el("span", { class: "what" }, what));
}

// The outlined "Text ↗" beside a recording: its words, on the publisher's site.
export const textButton = (href, what, where) => el("a", { class: "btn textbtn", href, target: "_blank", rel: "noopener",
  "aria-label": `Text of ${what} at ${where} (leaves this app)` }, "Text ↗");

export function providerLink(slot, text = "Open publisher page") {
  return el("a", { class: "btn", href: slot.page, target: "_blank", rel: "noopener" }, text + " ↗");
}
