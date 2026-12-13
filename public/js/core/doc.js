// Reading a spec or plan (Markdown): its sections and its acceptance criteria. No DOM, so tests can import it.

/** Splits on "## " headings: [{ title, text }]. Text before the first heading has the title "". */
export function sections(md) {
  const out = [];
  let cur = { title: "", lines: [] };
  for (const line of md.split("\n")) {
    const h = /^## +(.*)$/.exec(line);
    if (h) {
      out.push(cur);
      cur = { title: h[1].trim(), lines: [] };
    } else cur.lines.push(line);
  }
  out.push(cur);
  return out.map((s) => ({ title: s.title, text: s.lines.join("\n").trim() })).filter((s) => s.title || s.text);
}

/** The criteria in a section: [{ id, text }]. An indented line continues the one before. */
export function criteria(text) {
  const out = [];
  for (const line of text.split("\n")) {
    const m = /^\s*(?:[-*]|\d+\.)?\s*\**(AC\d+)\**[.:)]?\**\s*(.*)$/.exec(line);
    if (m) out.push({ id: m[1], text: m[2].trim() });
    else if (out.length && /^\s+\S/.test(line)) out.at(-1).text += ` ${line.trim()}`;
  }
  return out;
}
