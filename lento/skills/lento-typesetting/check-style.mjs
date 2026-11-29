#!/usr/bin/env node
// Lento house-style linter (see SKILL.md and the repo's docs/house-style.md).
// Reads Markdown or plain text from a file path or "-" (stdin) and prints advice,
// one line per finding: "line N: <rule>: <message>". It lints only what the
// print kernel can't fix by itself (quotes, dashes, unit spacing and runts it
// fixes on its own). Advice never fails: exit 0 with or without findings; exit 2
// when the input can't be read. Plain Node, no dependencies: the plugin ships
// standalone.
import { readFileSync } from "node:fs";

const SMALL = new Set(["a", "an", "and", "as", "at", "but", "by", "for", "from", "in", "into", "of", "on", "or", "the", "to", "with", "vs"]);
const NUMBER_WORDS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "a dozen"];
const QTY_UNITS = "cups?|tbsp|tsp|tablespoons?|teaspoons?|lbs?|pounds?|oz|ounces?|cans?|boxes?|bags?|packs?|bottles?|cloves?|sticks?|eggs?|dozen|g|kg|ml|l";

/** Capitalised words that aren't the first: a Title Case heading has two or more. */
function isTitleCase(text) {
  const words = text.split(/\s+/).filter((w) => /^[A-Za-z]/.test(w));
  if (words.length < 3) return false;
  const rest = words.slice(1).filter((w) => !SMALL.has(w.toLowerCase()));
  if (rest.length < 2) return false;
  const caps = rest.filter((w) => /^[A-Z][a-z]/.test(w));
  return caps.length >= 2 && caps.length / rest.length >= 0.75;
}

export function lint(text) {
  const findings = [];
  const add = (line, rule, message) => findings.push({ line, rule, message });
  let inFence = false;
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = i + 1;
    if (/^\s*```/.test(raw)) { inFence = !inFence; return; }
    if (inFence) return;
    // Inline code never counts.
    const src = raw.replace(/`[^`]*`/g, "``");
    const heading = /^\s*#{1,6}\s+(.*)$/.exec(src);
    const item = /^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?(.*)$/.exec(src);
    const body = heading ? heading[1] : item ? item[1] : src;

    if (heading && isTitleCase(heading[1])) add(line, "sentence-case", `heading "${heading[1].trim()}" is in Title Case; use sentence case`);
    for (const m of body.matchAll(/\b[A-Z]{4,}\b/g)) {
      add(line, "all-caps", `"${m[0]}" is in capitals; use sentence case unless it is a name`);
    }
    if (/!/.test(body.replace(/!\[[^\]]*\]\([^)]*\)/g, ""))) add(line, "exclamation", "no exclamation marks (calm voice)");
    if (/(^|[.!?]\s+)\d/.test(body.trim()) && !item) add(line, "numeral-start", "a sentence starts with a numeral; recast it");
    for (const m of body.matchAll(new RegExp(`\\b(${NUMBER_WORDS.join("|")})\\s+(${QTY_UNITS})\\b`, "gi"))) {
      add(line, "quantity-numeral", `"${m[0]}": use a numeral for a quantity ("${m[0].replace(/^\S+/, "2")}")`);
    }
    for (const m of body.matchAll(/\b\d{1,2}(?::\d{2})?\s?(AM|PM|am|pm|A\.M\.|P\.M\.)(?![a-z])/g)) {
      add(line, "time", `"${m[0]}": write times as "7:30 a.m."`);
    }
    for (const m of body.matchAll(/\b\d{1,2}:00\s?(?:a\.m\.|p\.m\.)/g)) {
      add(line, "time", `"${m[0]}": drop ":00" ("7 a.m.")`);
    }
    for (const m of body.matchAll(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.? \d{1,2}(st|nd|rd|th)\b/g)) {
      add(line, "date", `"${m[0]}": no ordinal in a date ("${m[0].replace(/(st|nd|rd|th)$/, "")}")`);
    }
    // A series "a, b and c" (one or two short words per item) with no comma before "and"/"or".
    for (const m of body.matchAll(/\b([\w'-]+(?: [\w'-]+)?), ([\w'-]+(?: [\w'-]+)?) (and|or) ([\w'-]+)/g)) {
      if (m[2] === "and" || m[2] === "or" || /^(and|or) /.test(m[2])) continue;
      add(line, "serial-comma", `"${m[0]}": add a serial comma before "${m[3]}"`);
    }
    if (item && /[a-z]\.$/.test(item[1].trim()) && item[1].trim().split(/\s+/).length < 4) {
      add(line, "item-period", `list item "${item[1].trim()}" ends with a period; drop it unless it is a sentence`);
    }
  });
  return findings;
}

function main() {
  const arg = process.argv[2];
  if (!arg) {
    process.stderr.write("usage: node check-style.mjs <file.md | ->\n");
    process.exit(2);
  }
  let text;
  try {
    text = readFileSync(arg === "-" ? 0 : arg, "utf8");
  } catch (e) {
    process.stderr.write(`check-style: can't read ${arg}: ${e.message}\n`);
    process.exit(2);
  }
  const findings = lint(text);
  if (findings.length === 0) {
    process.stdout.write("check-style: no house-style advice.\n");
  } else {
    for (const f of findings) process.stdout.write(`line ${f.line}: ${f.rule}: ${f.message}\n`);
    process.stdout.write(`check-style: ${findings.length} suggestion${findings.length === 1 ? "" : "s"} (advice, not errors).\n`);
  }
  process.exit(0);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
