// An Edit or Write request as diff lines, so you approve a change you can read, not its JSON. No DOM: tested in node.

/** One line each: [kind, text], kind " " (context), "-", "+" or "@" (a header). */
export function editDiff(tool, input, root = "") {
  const file = String(input.file_path ?? "");
  const rel = root && file.startsWith(root + "/") ? file.slice(root.length + 1) : file;
  if (tool === "Write") return [["@", `${rel} (whole file)`], ...lines(input.content).map((l) => ["+", l])];
  const edits = tool === "MultiEdit" && Array.isArray(input.edits) ? input.edits : [input];
  const out = [];
  for (const e of edits) out.push(["@", `${rel}${e.replace_all ? " (every occurrence)" : ""}`], ...hunk(lines(e.old_string), lines(e.new_string)));
  return out;
}

const lines = (s) => String(s ?? "").replace(/\n$/, "").split("\n");

/** Old against new: the lines they share at the start and end stay context, the middle is removed and added. */
function hunk(a, b) {
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let end = 0;
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  return [
    ...a.slice(0, start).map((l) => [" ", l]),
    ...a.slice(start, a.length - end).map((l) => ["-", l]),
    ...b.slice(start, b.length - end).map((l) => ["+", l]),
    ...a.slice(a.length - end).map((l) => [" ", l]),
  ];
}
