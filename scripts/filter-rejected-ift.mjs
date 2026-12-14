#!/usr/bin/env node
import fs from "node:fs";

const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/filter-rejected-ift.mjs <ift_report.csv>");
  process.exit(1);
}

const CODE_HINTS = {
  "319": "Check filer bn15 program suffix (RP for T4/T4A/T5018, RZ for T5); do not use recipient ID.",
  "322": "Check rpt_tcd summary/slip order (O/O for rejected original, A/A for amendment, A/C for T5 cancel).",
  "25": "Review: reconcile summary dollar totals against all enclosed slip amounts in integer cents.",
  "324": "Review: reconcile summary slp_cnt against actual slip node count.",
  "73": "Review: amendment (rpt_tcd=A) requires matching accepted original receipt before resubmitting."
};

const lines = fs.readFileSync(file, "utf8").trim().split(/\r?\n/);
const headers = lines[0].split(",");
const rows = lines.slice(1).map((line) => {
  const cols = [];
  let cur = "";
  let inQ = false;
  for (const ch of line) {
    if (ch === "\"") { inQ = !inQ; continue; }
    if (ch === "," && !inQ) { cols.push(cur); cur = ""; continue; }
    cur += ch;
  }
  cols.push(cur);
  return Object.fromEntries(headers.map((h, i) => [h.trim(), (cols[i] ?? "").trim()]));
});

const accepted = rows.filter((r) => r.status.toLowerCase() === "accepted");
const rejected = rows.filter((r) => r.status.toLowerCase() === "rejected");

console.log(`Accepted (LEAVE OUT of retry XML): ${accepted.length}`);
for (const r of accepted) {
  console.log(`  SKIP  ${r.filer_account} (${r.return_type} ${r.tax_year}, ${r.slp_cnt} slips)`);
}
console.log(`Rejected (REBUILD & RESUBMIT ONLY THESE): ${rejected.length}`);
for (const r of rejected) {
  const codes = r.error_codes.split(/[;|,\s]+/).filter(Boolean);
  console.log(`  RETRY ${r.filer_account} (${r.return_type} ${r.tax_year}, slp_cnt=${r.slp_cnt}) -> codes=[${codes.join(",")}]`);
  for (const c of codes) {
    console.log(`        [${c}] ${CODE_HINTS[c] || "Check CRA validation table."}`);
  }
}
console.log(`T619 <summ_cnt> for retry XML = ${rejected.length} (returns, not slips)`);
