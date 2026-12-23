import fs from "node:fs";
import path from "node:path";

// Settings saved in the app (the Settings screen), kept in <DATA_DIR>/settings.json. A saved value overrides the
// environment variable of the same name. Saved values apply while the server runs, except the ones declared restart (settings.ts).

export const overridesFile = (dataDir: string) => path.join(dataDir, "settings.json");

export function readOverrides(file: string): Record<string, string> {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw new Error(`${file}: ${(e as Error).message}. Fix or delete it (it holds the settings saved in the app)`);
  }
}

/** value null: the environment's value again. Written whole, through a temp file: a crash never leaves half a file. */
export function saveOverride(file: string, name: string, value: string | null): Record<string, string> {
  const all = readOverrides(file);
  if (value === null) delete all[name];
  else all[name] = value;
  fs.writeFileSync(`${file}.tmp`, `${JSON.stringify(all, null, 2)}\n`);
  fs.renameSync(`${file}.tmp`, file);
  return all;
}
