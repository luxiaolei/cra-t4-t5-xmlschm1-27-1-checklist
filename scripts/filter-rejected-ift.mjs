#!/usr/bin/env node
import fs from "node:fs";

const file = process.argv[2];
if (!file || process.argv.length !== 3) {
  console.error("Usage: node scripts/filter-rejected-ift.mjs <ift_report.csv>");
  process.exit(2);
}

const CODE_HINTS = {
  "319": "Check filer bn15 program suffix (RP for T4/T4A, RZ for T5/T5018). Use the filer account.",
  "322": "Check rpt_tcd summary/slip order (O/O for rejected original, A/A for amendment, A/C for T5 cancel).",
  "25": "Review: reconcile summary dollar totals against all enclosed slip amounts in integer cents.",
  "324": "Review: reconcile summary slp_cnt against actual slip node count.",
  "73": "Review: amendment (rpt_tcd=A) requires matching accepted original receipt before resubmitting."
};

function invalid() {
  console.error("Expected a readable UTF-8 CSV in the sample format with Accepted or Rejected rows.");
  process.exit(2);
}

let text;
try {
  text = new TextDecoder("utf-8", { fatal: true }).decode(fs.readFileSync(file));
} catch {
  invalid();
}
const lines = text.trim().split(/\r?\n/);
const headers = lines[0].split(",").map(h => h.trim());
const required = ["status", "return_type", "tax_year", "slp_cnt", "error_codes"];
if (lines.length < 2 || new Set(headers).size !== headers.length || required.some(h => !headers.includes(h))) invalid();
const rows = lines.slice(1).map((line, index) => {
  const cols = [];
  let cur = "";
  let inQ = false;
  for (const ch of line) {
    if (ch === "\"") { inQ = !inQ; continue; }
    if (ch === "," && !inQ) { cols.push(cur); cur = ""; continue; }
    cur += ch;
  }
  cols.push(cur);
  if (inQ || cols.length !== headers.length) invalid();
  const row = Object.fromEntries(headers.map((h, i) => [h, cols[i].trim()]));
  if (!/^(accepted|rejected)$/i.test(row.status) || !/^T\d{1,4}[A-Z]?$/.test(row.return_type) ||
      !/^\d{4}$/.test(row.tax_year) || !/^\d{1,7}$/.test(row.slp_cnt) ||
      row.error_codes.split(/[;|,\s]+/).some(c => c && !/^\d{1,4}$/.test(c))) invalid();
  return { ...row, line: index + 2 };
});

const accepted = rows.filter((r) => r.status.toLowerCase() === "accepted");
const rejected = rows.filter((r) => r.status.toLowerCase() === "rejected");

console.log(`Accepted (LEAVE OUT of retry XML): ${accepted.length}`);
for (const r of accepted) {
  console.log(`  SKIP  line ${r.line} (${r.return_type} ${r.tax_year}, ${r.slp_cnt} slips)`);
}
console.log(`Rejected (REVIEW FOR RETRY): ${rejected.length}`);
for (const r of rejected) {
  const codes = r.error_codes.split(/[;|,\s]+/).filter(Boolean);
  console.log(`  RETRY line ${r.line} (${r.return_type} ${r.tax_year}, slp_cnt=${r.slp_cnt}) -> codes=[${codes.join(",")}]`);
  for (const c of codes) {
    console.log(`        [${c}] ${CODE_HINTS[c] || "Check CRA validation table."}`);
  }
}
console.log(`T619 <summ_cnt> for retry XML = ${rejected.length} (returns)`);
