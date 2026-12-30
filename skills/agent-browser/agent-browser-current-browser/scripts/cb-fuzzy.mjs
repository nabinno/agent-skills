// Pure logic for cb's token-saving layer, kept apart from the cb script so it
// can be unit-tested (cb-fuzzy.test.mjs) without a browser:
//   - which helper a word means (exact, domain/op, unique prefix, unique substring)
//   - how big an agent-browser result may be before cb trims it, by kind of call
//   - the heavy-command hint, the usage-log line and its summary

// agent-browser commands that a helper must never shadow.
export const AB_COMMANDS = new Set([
  "open", "goto", "navigate", "read", "click", "dblclick", "type", "fill", "press", "keyboard", "hover", "focus",
  "check", "uncheck", "select", "drag", "upload", "download", "scroll", "scrollintoview", "wait", "screenshot",
  "pdf", "snapshot", "eval", "connect", "close", "back", "forward", "reload", "get", "is", "find", "mouse", "set",
  "network", "cookies", "storage", "tab", "diff", "batch", "skills", "console", "errors", "dialog", "frame",
  "highlight", "record", "trace", "profile", "state", "inspect", "styles", "sleep", "session", "window",
  "done", "show", "scope", "allow",
]);

// ---------------------------------------------------------------- helpers

// Parse the leading "# key: value" metadata block of a helper script.
export function parseMeta(text) {
  const meta = {};
  for (const line of text.split("\n").slice(0, 20)) {
    const m = /^#\s*([a-z_-]+):\s*(.*)$/.exec(line);
    if (m) meta[m[1]] ??= m[2].trim();
  }
  return meta;
}

// helpers: [{ name: "domain/op", path, meta }]. Later layers override earlier
// ones with the same name (user-local over bundled).
export function mergeLayers(...layers) {
  const byName = new Map();
  for (const layer of layers) for (const h of layer) byName.set(h.name, h);
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

// Resolve what the user typed to a helper:
//   exact "domain/op" > exact bare op > unique prefix > unique substring.
// Only helpers declared `side_effects: none` can be reached by a prefix or
// substring: a loose word must never navigate or write. Returns
// { helper } | { ambiguous: [names] } | null.
export function resolveHelper(word, helpers) {
  if (!word || word.startsWith("-") || word.startsWith("_")) return null;
  const w = word.toLowerCase();
  const op = (h) => h.name.split("/").pop();
  const readOnly = (h) => /^none\b/.test((h.meta?.side_effects ?? "").trim());
  const tiers = [
    (h) => h.name.toLowerCase() === w,
    (h) => op(h).toLowerCase() === w,
    (h) => readOnly(h) && w.length >= 3 && op(h).toLowerCase().startsWith(w),
    (h) => readOnly(h) && w.length >= 3 && h.name.toLowerCase().includes(w),
  ];
  for (const t of tiers) {
    const hits = helpers.filter(t);
    if (hits.length === 1) return { helper: hits[0] };
    if (hits.length > 1) return { ambiguous: hits.map((h) => h.name) };
  }
  return null;
}

// A helper may be reached by a bare/fuzzy word only if the word is not an
// agent-browser command; "domain/op" always goes to helpers.
export const wantsHelper = (word) => word.includes("/") || !AB_COMMANDS.has(word);

export function formatIndex(helpers) {
  return helpers.map((h) => `${h.name} | ${h.meta.description ?? ""} | ${h.meta.inputs ?? ""}`).join("\n");
}

// ---------------------------------------------------------------- output policy

const SCOPE_FLAGS = new Set(["-i", "--interactive", "-s", "--selector", "-d", "--depth", "--max-output"]);

// Decide by the features of the call (not by one global limit):
//   full-page snapshot     capture, 12000 chars, with a hint toward helpers
//   scoped snapshot/get/diff  capture, 40000 chars
//   eval                    capture, 40000 chars (often legitimate data dumps)
//   everything else         untouched (pointer input, navigation, keystrokes, ...)
// CB_MAX overrides every cap (0 = never trim).
export function classify(argv, env = {}) {
  const [cmd, sub] = argv;
  const override = env.CB_MAX === undefined || env.CB_MAX === "" ? null : Number(env.CB_MAX);
  const cap = (n) => (override === null || Number.isNaN(override) ? n : override);
  if (cmd === "snapshot") {
    const scoped = argv.slice(1).some((a) => SCOPE_FLAGS.has(a) || a.startsWith("--selector="));
    return scoped ? { kind: "scoped-read", capture: true, cap: cap(40000) } : { kind: "full-read", capture: true, cap: cap(12000), hint: true };
  }
  if (cmd === "get" || cmd === "diff") return { kind: "scoped-read", capture: true, cap: cap(40000) };
  if (cmd === "eval") return { kind: "eval", capture: true, cap: cap(40000), stdinSafe: true };
  return { kind: "other", capture: false, cap: 0 };
}

// Trim by characters (not bytes); returns { text, trimmed, total }.
export function capText(text, cap) {
  const chars = [...text];
  if (!cap || chars.length <= cap) return { text, trimmed: false, total: chars.length };
  return { text: chars.slice(0, cap).join(""), trimmed: true, total: chars.length };
}

export const trimNotice = (shown, total) =>
  `[cb: trimmed ${shown} of ${total} chars; scope the command (snapshot -i / -s <selector>, get text <selector>) or set CB_MAX=0 for the full output]`;

export const heavyHint = (session) =>
  `cb: a full-page snapshot is heavy. Cheaper: cb ${session} digest | cb ${session} locate <regex> | snapshot -i -c | snapshot -s <selector> -c`;

// ---------------------------------------------------------------- usage log

// Only the kind of call, its name and output sizes are logged. For eval the
// log also keeps the script's shape (evalShape): the script with every quoted
// literal removed, so URLs, names and ids never reach the log. For the read
// commands in SHAPED_NAMES that take a selector (get, snapshot) it keeps the
// argument shape (argShape). Typed text (type, fill, keyboard) is never logged.
export const usageLine = ({ at = Date.now(), session, kind, name, rawChars, shownChars, shape = "" }) =>
  [Math.floor(at / 1000), session, kind, name, rawChars, shownChars, shape].join("\t").replace(/\t+$/, "");

// Shape of an eval script: quoted strings (', ", `) become ?, numbers become 0,
// whitespace collapses to one space, and the result is cut to max characters.
// Identifiers and operators stay, which is what shows the procedure. A quote
// that never closes drops the rest of the script (the safe side for a log).
export function evalShape(code, max = 60) {
  const s = String(code ?? "")
    .replace(/`(?:\\[\s\S]|[^`\\])*`|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, "?")
    .replace(/[`'"][\s\S]*$/, "?")
    .replace(/\b\d+(?:\.\d+)?\b/g, "0")
    .replace(/\s+/g, " ")
    .trim();
  return s.length > max ? s.slice(0, max) : s;
}

// Read commands whose logged shape is kept (eval: the script; get, snapshot: the selector argument).
const SHAPED_NAMES = new Set(["eval", "get", "snapshot"]);

// Shape of the arguments of a selector command: quotes dropped (the selector stays), digit runs
// become 0 (ids), whitespace collapses, cut to max characters. Empty when there are no arguments.
export function argShape(args, max = 60) {
  const s = (args ?? []).join(" ")
    .replace(/["'`]/g, "")
    .replace(/\b\d+(?:\.\d+)?\b/g, "0")
    .replace(/\s+/g, " ")
    .trim();
  return s.length > max ? s.slice(0, max) : s;
}

// Totals per shape (rows with kind cb and a shape column; eval and the selector commands), most shown chars first.
// Rows of the selector commands are keyed "<name> <shape>" so that get and snapshot selectors read as such.
export function summarizeShapes(text) {
  const rows = new Map();
  for (const line of text.split("\n")) {
    const [, , kind, name, , shown, shape] = line.split("\t");
    if (kind !== "cb" || !SHAPED_NAMES.has(name) || !shape) continue;
    const key = name === "eval" ? shape : `${name} ${shape}`;
    const r = rows.get(key) ?? { shape: key, calls: 0, shown: 0 };
    r.calls++;
    r.shown += Number(shown) || 0;
    rows.set(key, r);
  }
  return [...rows.values()].sort((a, b) => b.shown - a.shown);
}

export function formatShapes(rows, top = 15) {
  const head = `${"shown".padStart(10)} ${"calls".padStart(6)}  shape (eval: quoted literals removed; get/snapshot: selector argument)`;
  return [head, ...rows.slice(0, top).map((r) => `${String(r.shown).padStart(10)} ${String(r.calls).padStart(6)}  ${r.shape}`)].join("\n");
}

export function summarizeUsage(text) {
  const rows = new Map();
  for (const line of text.split("\n")) {
    const [, , kind, name, raw, shown] = line.split("\t");
    if (!name) continue;
    const k = `${kind} ${name}`;
    const r = rows.get(k) ?? { kind, name, calls: 0, raw: 0, shown: 0 };
    r.calls++;
    r.raw += Number(raw) || 0;
    r.shown += Number(shown) || 0;
    rows.set(k, r);
  }
  return [...rows.values()].sort((a, b) => b.shown - a.shown);
}

export function formatStats(rows) {
  const head = `${"kind name".padEnd(34)} ${"calls".padStart(6)} ${"raw-chars".padStart(10)} ${"shown".padStart(10)} ${"avg".padStart(8)}`;
  return [head, ...rows.map((r) => `${`${r.kind} ${r.name}`.padEnd(34)} ${String(r.calls).padStart(6)} ${String(r.raw).padStart(10)} ${String(r.shown).padStart(10)} ${String(Math.round(r.shown / r.calls)).padStart(8)}`)].join("\n");
}
