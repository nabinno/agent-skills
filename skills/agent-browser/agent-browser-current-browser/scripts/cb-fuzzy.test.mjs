import assert from "node:assert/strict";
import { test } from "node:test";
import { argShape, capText, classify, evalShape, formatShapes, formatStats, mergeLayers, parseMeta, resolveHelper, summarizeShapes, summarizeUsage, usageLine, wantsHelper } from "./cb-fuzzy.mjs";

const H = (name, side_effects = "none") => ({ name, path: `/x/${name}`, meta: { side_effects } });
const helpers = [H("common/digest"), H("common/locate"), H("common/wait-text"), H("common/wait-for-selector"), H("gmail/list-inbox", "navigates"), H("jira/issue"), H("kintone/record")];

test("resolveHelper: exact, domain/op, unique prefix, unique substring, ambiguous, none", () => {
  assert.equal(resolveHelper("common/digest", helpers).helper.name, "common/digest");
  assert.equal(resolveHelper("digest", helpers).helper.name, "common/digest");
  assert.equal(resolveHelper("dig", helpers).helper.name, "common/digest");
  assert.equal(resolveHelper("list-inbox", helpers).helper.name, "gmail/list-inbox"); // exact bare op is fine
  assert.equal(resolveHelper("inbox", helpers), null); // loose word must not reach a navigating helper
  assert.deepEqual(resolveHelper("wait", helpers).ambiguous, ["common/wait-text", "common/wait-for-selector"]);
  assert.equal(resolveHelper("zzz", helpers), null);
  assert.equal(resolveHelper("-x", helpers), null);
  assert.equal(resolveHelper("_lib.sh", helpers), null);
});

test("resolveHelper: writes and navigation are never reachable by prefix or substring", () => {
  const hs = [H("kintone/save-record", "writes"), H("x/dig-site", "navigates")];
  assert.equal(resolveHelper("sav", hs), null);
  assert.equal(resolveHelper("dig", hs), null);
  assert.equal(resolveHelper("save-record", hs).helper.name, "kintone/save-record");
});

test("resolveHelper: a two-letter word does not prefix- or substring-match", () => {
  assert.equal(resolveHelper("is", helpers), null);
});

test("wantsHelper: agent-browser commands are never shadowed, domain/op always goes to helpers", () => {
  assert.equal(wantsHelper("snapshot"), false);
  assert.equal(wantsHelper("find"), false);
  assert.equal(wantsHelper("digest"), true);
  assert.equal(wantsHelper("find/x"), true);
});

test("mergeLayers: later layer overrides the same name", () => {
  const a = { ...H("common/digest"), path: "bundled" };
  const b = { ...H("common/digest"), path: "local" };
  assert.equal(mergeLayers([a], [b]).find((h) => h.name === "common/digest").path, "local");
});

test("parseMeta reads the leading metadata block", () => {
  const m = parseMeta("#!/usr/bin/env bash\n# name: a/b\n# description: does x\n# inputs: s\n# side_effects: none\n\necho hi\n# name: late\n");
  assert.deepEqual(m, { name: "a/b", description: "does x", inputs: "s", side_effects: "none" });
});

test("classify: caps depend on the kind of call", () => {
  assert.deepEqual(classify(["snapshot", "-c"]), { kind: "full-read", capture: true, cap: 12000, hint: true });
  assert.equal(classify(["snapshot", "-i", "-c"]).cap, 40000);
  assert.equal(classify(["snapshot", "-s", "main"]).kind, "scoped-read");
  assert.equal(classify(["get", "text", "main"]).capture, true);
  assert.equal(classify(["eval", "1+1"]).cap, 40000);
  assert.equal(classify(["click", "@e1"]).capture, false);
  assert.equal(classify(["fill", "@e1", "x"]).capture, false);
});

test("classify: CB_MAX overrides, 0 means unlimited, junk is ignored", () => {
  assert.equal(classify(["snapshot"], { CB_MAX: "500" }).cap, 500);
  assert.equal(classify(["snapshot"], { CB_MAX: "0" }).cap, 0);
  assert.equal(classify(["snapshot"], { CB_MAX: "abc" }).cap, 12000);
});

test("capText trims by characters, not bytes, and reports the total", () => {
  assert.deepEqual(capText("あいうえお", 3), { text: "あいう", trimmed: true, total: 5 });
  assert.deepEqual(capText("abc", 3), { text: "abc", trimmed: false, total: 3 });
  assert.deepEqual(capText("abc", 0), { text: "abc", trimmed: false, total: 3 });
});

test("usage log never carries arguments and summarizes per command", () => {
  const l1 = usageLine({ at: 1000, session: "cb-a", kind: "cb", name: "snapshot", rawChars: 20000, shownChars: 12000 });
  const l2 = usageLine({ at: 2000, session: "cb-a", kind: "helper", name: "common/digest", rawChars: 500, shownChars: 500 });
  const l3 = usageLine({ at: 3000, session: "cb-a", kind: "cb", name: "snapshot", rawChars: 10000, shownChars: 10000 });
  assert.equal(l1, "1\tcb-a\tcb\tsnapshot\t20000\t12000");
  const rows = summarizeUsage([l1, l2, l3].join("\n"));
  assert.equal(rows[0].name, "snapshot");
  assert.deepEqual([rows[0].calls, rows[0].raw, rows[0].shown], [2, 30000, 22000]);
  assert.match(formatStats(rows), /cb snapshot\s+2\s+30000\s+22000\s+11000/);
});

test("evalShape removes quoted literals and numbers, collapses whitespace and cuts to the limit", () => {
  const code = 'const b=document.querySelector("[data-qa=message_container]");\n  return b.innerText.slice(0, 40) + `x ${y}` + \'z\'';
  const shape = evalShape(code, 200);
  assert.equal(shape, "const b=document.querySelector(?); return b.innerText.slice(0, 0) + ? + ?");
  assert.ok(!shape.includes("message_container") && !shape.includes("\t") && !shape.includes("\n"));
  assert.equal(evalShape("document.title", 5), "docum");
  assert.equal(evalShape(undefined), "");
  assert.equal(evalShape('f("unterminated quote stays out', 200), "f(?");
});

test("usage rows with a shape: eval totals per shape, other commands unaffected", () => {
  const rows = [
    usageLine({ at: 1000, session: "cb-a", kind: "cb", name: "eval", rawChars: 900, shownChars: 900, shape: "a(?)" }),
    usageLine({ at: 2000, session: "cb-a", kind: "cb", name: "eval", rawChars: 100, shownChars: 100, shape: "a(?)" }),
    usageLine({ at: 3000, session: "cb-a", kind: "cb", name: "eval", rawChars: 50, shownChars: 50, shape: "b(0)" }),
    usageLine({ at: 4000, session: "cb-a", kind: "cb", name: "snapshot", rawChars: 800, shownChars: 800 }),
  ];
  assert.equal(rows[3], "4\tcb-a\tcb\tsnapshot\t800\t800");
  assert.equal(rows[0], "1\tcb-a\tcb\teval\t900\t900\ta(?)");
  assert.deepEqual(summarizeShapes(rows.join("\n")), [
    { shape: "a(?)", calls: 2, shown: 1000 },
    { shape: "b(0)", calls: 1, shown: 50 },
  ]);
  assert.equal(summarizeUsage(rows.join("\n")).find((r) => r.name === "eval").shown, 1050);
  assert.match(formatShapes(summarizeShapes(rows.join("\n")), 1), /^\s+shown\s+calls\s+shape/m);
});

test("argShape keeps the selector, drops quotes and digit runs, cuts to the limit", () => {
  assert.equal(argShape(["text", '"#main-content"']), "text #main-content");
  assert.equal(argShape(["-s", "#pageId-3383856607", "-c"]), "-s #pageId-0 -c");
  assert.equal(argShape(["-s", '[data-x="a b"]']), "-s [data-x=a b]");
  assert.equal(argShape([]), "");
  assert.equal(argShape(["abcdef"], 3), "abc");
});

test("get and snapshot selector rows are summarized as '<name> <shape>'; other commands are not", () => {
  const rows = [
    usageLine({ at: 1000, session: "cb-a", kind: "cb", name: "get", rawChars: 500, shownChars: 500, shape: "text #main-content" }),
    usageLine({ at: 2000, session: "cb-a", kind: "cb", name: "get", rawChars: 100, shownChars: 100, shape: "text #main-content" }),
    usageLine({ at: 3000, session: "cb-a", kind: "cb", name: "snapshot", rawChars: 900, shownChars: 900, shape: "-s .wiki-content -c" }),
    usageLine({ at: 4000, session: "cb-a", kind: "cb", name: "type", rawChars: 9, shownChars: 9 }),
  ];
  assert.deepEqual(summarizeShapes(rows.join("\n")), [
    { shape: "snapshot -s .wiki-content -c", calls: 1, shown: 900 },
    { shape: "get text #main-content", calls: 2, shown: 600 },
  ]);
});

test("helper-internal eval rows: kept out of the agent's eval shapes, listed as their own kind", () => {
  const rows = [
    usageLine({ at: 1000, session: "cb-a", kind: "cb", name: "eval", rawChars: 100, shownChars: 100, shape: "a(?)" }),
    usageLine({ at: 2000, session: "cb-a", kind: "internal", name: "eval", rawChars: 9000, shownChars: 9000, shape: "document.querySelector(?).innerText" }),
    usageLine({ at: 3000, session: "cb-a", kind: "internal", name: "eval", rawChars: 4000, shownChars: 4000, shape: "a(?)" }),
  ];
  assert.deepEqual(summarizeShapes(rows.join("\n")), [{ shape: "a(?)", calls: 1, shown: 100 }]);
  const usage = summarizeUsage(rows.join("\n"));
  assert.equal(usage.find((r) => r.kind === "internal" && r.name === "eval").shown, 13000);
  assert.equal(usage.find((r) => r.kind === "cb" && r.name === "eval").shown, 100);
});

test("a real bundled helper header parses with side_effects and is reachable by prefix", async () => {
  const { readFileSync } = await import("node:fs");
  const meta = parseMeta(readFileSync(new URL("../helpers/common/digest", import.meta.url), "utf8"));
  assert.equal(meta.side_effects, "none");
  assert.equal(resolveHelper("dig", [{ name: "common/digest", path: "x", meta }]).helper.name, "common/digest");
});
