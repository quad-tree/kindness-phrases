#!/usr/bin/env -S deno run --allow-read --allow-net
/**
 * validate_phrases.ts — lean curation gate for phrases.csv.
 *
 * No DuckDB, no DB, no extra stack: raw Deno + @std/csv only.
 * Run in CI on every PR and locally before merge:
 *
 *   deno task validate                 # validates ./phrases.csv
 *   deno run -A scripts/validate_phrases.ts <url-or-path>
 *
 * Checks:
 *   - header matches the canonical schema
 *   - required fields present (phrase_key, lang, text)
 *   - no duplicate (phrase_key, lang)
 *   - lang is a short code; status in {approved, pending}
 *   - added_at is YYYY-MM-DD
 *   - every phrase_key has at least an English (en) row
 *   - reports per-language coverage so translators see the gaps
 *
 * Exit code 0 = clean, 1 = problems found (fails the CI job).
 */
import { parse } from "jsr:@std/csv/parse";

const COLUMNS = [
  "phrase_key",
  "lang",
  "text",
  "author",
  "tags",
  "contributor",
  "added_at",
  "status",
] as const;

const VALID_STATUS = new Set(["approved", "pending"]);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const KEY_RE = /^k\d{4,}$/;
const LANG_RE = /^[a-z]{2}(-[a-z]{2})?$/;

type Row = Record<(typeof COLUMNS)[number], string>;

async function load(src: string): Promise<string> {
  if (/^https?:\/\//.test(src)) {
    const res = await fetch(src);
    if (!res.ok) throw new Error(`fetch ${src} -> ${res.status}`);
    return await res.text();
  }
  return await Deno.readTextFile(src);
}

function main(rows: Row[]): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  const langCounts = new Map<string, number>();
  const keysByLang = new Map<string, Set<string>>();
  const allKeys = new Set<string>();

  rows.forEach((r, i) => {
    const line = i + 2; // +1 header, +1 1-based
    const where = `row ${line} (${r.phrase_key || "?"}/${r.lang || "?"})`;

    if (!r.phrase_key) errors.push(`${where}: missing phrase_key`);
    else if (!KEY_RE.test(r.phrase_key)) {
      errors.push(`${where}: phrase_key must look like k0001`);
    }
    if (!r.lang) errors.push(`${where}: missing lang`);
    else if (!LANG_RE.test(r.lang)) errors.push(`${where}: bad lang code "${r.lang}"`);
    if (!r.text?.trim()) errors.push(`${where}: empty text`);
    if (r.status && !VALID_STATUS.has(r.status)) {
      errors.push(`${where}: status must be approved|pending, got "${r.status}"`);
    }
    if (r.added_at && !DATE_RE.test(r.added_at)) {
      errors.push(`${where}: added_at must be YYYY-MM-DD, got "${r.added_at}"`);
    }

    const dupKey = `${r.phrase_key}|${r.lang}`;
    if (seen.has(dupKey)) errors.push(`${where}: duplicate (phrase_key, lang)`);
    seen.add(dupKey);

    if (r.phrase_key && r.lang) {
      allKeys.add(r.phrase_key);
      langCounts.set(r.lang, (langCounts.get(r.lang) ?? 0) + 1);
      if (!keysByLang.has(r.lang)) keysByLang.set(r.lang, new Set());
      keysByLang.get(r.lang)!.add(r.phrase_key);
    }
  });

  // Every phrase must have an English base row.
  const enKeys = keysByLang.get("en") ?? new Set();
  for (const k of allKeys) {
    if (!enKeys.has(k)) errors.push(`phrase_key ${k}: missing required "en" row`);
  }

  // Coverage report (informational, not an error).
  console.log(`\nphrases: ${allKeys.size} unique keys, ${rows.length} rows`);
  const langs = [...langCounts.keys()].sort();
  for (const lang of langs) {
    const have = keysByLang.get(lang)!.size;
    const pct = ((have / allKeys.size) * 100).toFixed(0);
    console.log(`  ${lang}: ${have}/${allKeys.size} keys (${pct}%)`);
  }

  return errors;
}

if (import.meta.main) {
  const src = Deno.args[0] ?? "./phrases.csv";
  const text = await load(src);
  const rows = parse(text, { skipFirstRow: true, columns: COLUMNS }) as Row[];

  // header sanity: parse() with columns is forgiving, so re-check the raw header
  const header = text.split(/\r?\n/)[0].trim();
  if (header !== COLUMNS.join(",")) {
    console.error(`✗ header mismatch.\n  expected: ${COLUMNS.join(",")}\n  got:      ${header}`);
    Deno.exit(1);
  }

  const errors = main(rows);
  if (errors.length) {
    console.error(`\n✗ ${errors.length} problem(s):`);
    for (const e of errors) console.error("  - " + e);
    Deno.exit(1);
  }
  console.log("\n✓ phrases.csv is valid.");
}
