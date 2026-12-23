#!/usr/bin/env node
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const PAIRS = {
  T4: [
    ["empt_incamt", "tot_empt_incamt"],
    ["cpp_cntrb_amt", "tot_empe_cpp_amt"],
    ["empe_eip_amt", "tot_empe_eip_amt"],
    ["itx_ddct_amt", "tot_itx_ddct_amt"],
  ],
  T4A: [["fee_or_oth_srvc_amt", "tot_fee_or_oth_srvc_amt"]],
  T5: [
    ["actl_dvnd_amt", "tot_actl_dvnd_amt"],
    ["cdn_int_amt", "tot_cdn_int_amt"],
    ["elig_dvnd_amt", "tot_elig_dvnd_amt"],
    ["tx_elig_dvnd_amt", "tot_tx_elig_dvnd_amt"],
    ["elig_dvnd_tx_cr_amt", "tot_elig_dvnd_tx_cr_amt"],
  ],
};

function toCents(raw) {
  const m = String(raw || "").trim().match(/^(\d+)(?:\.(\d{1,2}))?$/);
  return m ? BigInt(m[1]) * 100n + BigInt((m[2] ?? "").padEnd(2, "0")) : null;
}

function luhnOk(digits) {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[i]) * (i % 2 === 1 ? 2 : 1);
    if (d > 9) d -= 9;
    sum += d;
  }
  return sum % 10 === 0;
}

function checkXml(filePath) {
  const xml = readFileSync(filePath, "utf8");
  const errors = [];
  const warnings = [];

  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) errors.push("XXE_FORBIDDEN_DTD");
  if (/<trnmtr_nbr\b/i.test(xml)) errors.push("T619_LEGACY_TRNMTR_NBR");
  if (/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);)/i.test(xml)) errors.push("UNESCAPED_AMPERSAND");
  if (/<([A-Za-z0-9_]+)\b[^>]*>\s*<\/\1>|<[A-Za-z0-9_]+\b[^>]*\/>/.test(xml)) errors.push("EMPTY_OPTIONAL_TAG");

  const zeroAmtTags = [...xml.matchAll(/<(fee_or_oth_srvc_amt|itx_ddct_amt|oth_incamt|actl_dvnd_amt|cdn_int_amt)>0+\.00<\/\1>/g)];
  for (const m of zeroAmtTags) errors.push(`ZERO_OPTIONAL_AMOUNT:${m[1]}`);

  const formMatch = xml.match(/<Return>\s*<(T4A|T5|T4|T5018)\b/);
  const ft = formMatch ? formMatch[1] : null;
  if (!ft) errors.push("MISSING_RETURN_FORM");

  if (ft) {
    const reqAccount = ft === "T4" || ft === "T4A" ? "RP" : "RZ";
    for (const m of xml.matchAll(/<bn>([^<]+)<\/bn>/g)) {
      if (!m[1].includes(reqAccount)) errors.push(`BN15_FORM_MISMATCH:${m[1]}!=expected_${reqAccount}`);
    }
    for (const m of xml.matchAll(/<sin>(\d{9})<\/sin>/g)) {
      if (m[1] !== "000000000" && (/^[08]/.test(m[1]) || !luhnOk(m[1]))) {
        errors.push(`SIN_INVALID:${m[1]}`);
      }
    }
    const pairs = PAIRS[ft] || [];
    for (const [sTag, tTag] of pairs) {
      let slipSum = 0n;
      for (const m of xml.matchAll(new RegExp(`<${sTag}>([^<]+)<\\/${sTag}>`, "g"))) {
        const c = toCents(m[1]);
        if (c !== null) slipSum += c;
      }
      const sumMatch = xml.match(new RegExp(`<${tTag}>([^<]+)<\\/${tTag}>`));
      if (sumMatch) {
        const decl = toCents(sumMatch[1]);
        if (decl !== null && slipSum !== decl) errors.push(`RECONCILE_MISMATCH:${tTag}`);
      }
    }

    const retBlocks = xml.match(/<Return\b[\s\S]*?<\/Return>/g) || [];
    const summCntMatch = xml.match(/<summ_cnt>(\d+)<\/summ_cnt>/);
    if (summCntMatch && Number(summCntMatch[1]) !== retBlocks.length) {
      errors.push(`T619_SUMM_CNT_MISMATCH:${summCntMatch[1]}!=${retBlocks.length}`);
    }
    const slips = xml.match(new RegExp(`<${ft}Slip\\b[\\s\\S]*?<\\/${ft}Slip>`, "g")) || [];
    const slpCntMatch = xml.match(/<slp_cnt>(\d+)<\/slp_cnt>/);
    if (slpCntMatch && Number(slpCntMatch[1]) !== slips.length) {
      errors.push(`ERR_SLIP_CNT:${slpCntMatch[1]}!=${slips.length}`);
    }
    const sumInner = (xml.match(new RegExp(`<${ft}Summary\\b[^>]*>([\\s\\S]*?)<\\/${ft}Summary>`)) || [])[1] || "";
    const sumRpt = (sumInner.match(/<rpt_tcd>([A-Z])<\/rpt_tcd>/) || [])[1];
    if (ft === "T5" && slips.some((s) => /<rpt_tcd>C<\/rpt_tcd>/.test(s))) {
      if (sumRpt && sumRpt !== "A" && sumRpt !== "C") {
        errors.push(`T5_CANCEL_SUMMARY_RPT_TCD_INVALID:${sumRpt}`);
      }
      warnings.push("T5_161_CANCEL_SUMMARY_CHECK");
    }
  }

  if (/<rpt_tcd>A<\/rpt_tcd>/.test(xml)) {
    warnings.push("CRA_CODE_73_CHECK_ORIGINAL_BEFORE_AMEND");
  }
  return { errors, warnings };
}

const cliArgs = process.argv.slice(2);
const strict = cliArgs.includes("--strict");
const positional = cliArgs.filter((a) => !a.startsWith("-"));
const target = resolve(positional[0] || "fixtures");
const isDir = statSync(target).isDirectory();
const files = isDir
  ? readdirSync(target).filter((f) => f.endsWith(".xml")).sort().map((f) => join(target, f))
  : [target];

let failCount = 0;
for (const f of files) {
  const res = checkXml(f);
  if (res.errors.length) failCount += 1;
  const status = res.errors.length ? "FAIL" : res.warnings.length ? "WARN" : "PASS";
  console.log(`${status} | ${f.split("/").pop()} | errors=${JSON.stringify(res.errors)} | warnings=${JSON.stringify(res.warnings)}`);
}

if (failCount > 0 && (!isDir || strict)) {
  process.exit(1);
}
