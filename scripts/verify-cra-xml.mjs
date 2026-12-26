#!/usr/bin/env node
import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join, resolve } from "node:path";

const PAIRS = {
  T4: [
    ["empt_incamt", "tot_empt_incamt"],
    ["cpp_cntrb_amt", "tot_empe_cpp_amt"],
    ["empe_eip_amt", "tot_empe_eip_amt"],
    ["itx_ddct_amt", "tot_itx_ddct_amt"],
  ],
  T4A: [["fee_or_oth_srvc_amt", "rpt_tot_fee_srvc_amt"]],
  T5018: [["sbctrcr_amt", "tot_sbctrcr_amt"]],
  T5: [
    ["actl_dvnd_amt", "tot_actl_dvnd_amt"],
    ["tx_dvnd_amt", "tot_tx_dvnd_amt"],
    ["dvnd_tx_cr_amt", "tot_dvnd_tx_cr_amt"],
    ["cdn_int_amt", "tot_cdn_int_amt"],
    ["actl_elg_dvamt", "tot_actl_elg_dvamt"],
    ["tx_elg_dvnd_pamt", "tot_tx_elg_dvamt"],
    ["enhn_dvtc_amt", "tot_enhn_dvtc_amt"],
  ],
};

// The older worksheet names remain in the intentionally failing examples.
const legacyTags = {
  rpt_tot_fee_srvc_amt: "tot_fee_or_oth_srvc_amt",
  actl_elg_dvamt: "elig_dvnd_amt",
  tot_actl_elg_dvamt: "tot_elig_dvnd_amt",
  tx_elg_dvnd_pamt: "tx_elig_dvnd_amt",
  tot_tx_elg_dvamt: "tot_tx_elig_dvnd_amt",
  enhn_dvtc_amt: "elig_dvnd_tx_cr_amt",
  tot_enhn_dvtc_amt: "tot_elig_dvnd_tx_cr_amt",
};

function amountsFor(xml, tag) {
  const values = fields(xml, tag);
  if (legacyTags[tag]) values.push(...fields(xml, legacyTags[tag]));
  return values.length > 1 ? [null] : values.map(toCents);
}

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

// These fixtures use simple, unprefixed tags. Reject unsupported syntax instead
// of silently counting partial matches. This is not an XML schema validator.
function checkNesting(xml) {
  const stack = [];
  const tags = /<(\/?)([A-Za-z_]\w*)(\/?)>|[^<]+/gy;
  while (tags.lastIndex < xml.length) {
    const m = tags.exec(xml);
    if (!m) return false;
    const [, close, name, empty] = m;
    if (!name) {
      if (!stack.length && m[0].trim()) return false;
    } else if (close) {
      if (empty || stack.pop() !== name) return false;
    } else if (!empty) stack.push(name);
  }
  return stack.length === 0;
}

function fields(xml, tag) {
  // tag always comes from a fixed list or the form allowlist.
  return Array.from(xml.matchAll(new RegExp("<" + tag + ">([\\s\\S]*?)</" + tag + ">", "g")), m => m[1].trim());
}

function checkXml(filePath) {
  const input = new TextDecoder("utf-8", { fatal: true }).decode(readFileSync(filePath));
  const errors = [];
  const warnings = [];
  if (/<!DOCTYPE|<!ENTITY/i.test(input)) return { errors: ["XXE_FORBIDDEN_DTD"], warnings };
  const xml = input.replace(/<!--[\s\S]*?-->/g, "").trim()
    .replace(/(<\/?\w+)\s+(\/?>)/g, "$1$2")
    .replace(/^<\?xml[^?]*\?>\s*/, "")
    .replace(/^<Submission\s+xmlns:xsi="http:\/\/www.w3.org\/2001\/XMLSchema-instance">/, "<Submission>");
  if (!checkNesting(xml) || !/^<Submission>[\s\S]*<\/Submission>$/.test(xml) ||
      fields(xml, "Submission").length !== 1) {
    return { errors: ["INVALID_OR_UNSUPPORTED_XML"], warnings };
  }
  if (/<trnmtr_nbr\b/i.test(xml)) errors.push("T619_LEGACY_TRNMTR_NBR");
  if (/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/.test(xml)) errors.push("UNESCAPED_AMPERSAND");
  if (/<(\w+)>\s*<\/\1>|<\w+\/>/.test(xml)) errors.push("EMPTY_OPTIONAL_TAG");

  const zeroAmtTags = [...xml.matchAll(/<(fee_or_oth_srvc_amt|itx_ddct_amt|oth_incamt|actl_dvnd_amt|cdn_int_amt)>0+\.00<\/\1>/g)];
  for (const m of zeroAmtTags) errors.push("ZERO_OPTIONAL_AMOUNT:" + m[1]);

  function checkCount(block, tag, actual, code) {
    const counts = fields(block, tag);
    if (counts.length !== 1 || !/^\d{1,6}$/.test(counts[0])) errors.push("INVALID_COUNT:" + tag);
    else if (Number(counts[0]) !== actual) errors.push(code + ":" + counts[0] + "!=" + actual);
  }

  const headers = fields(xml, "T619");
  const returns = fields(xml, "Return");
  if (headers.length !== 1) errors.push("EXPECTED_ONE_T619");
  else checkCount(headers[0], "summ_cnt", returns.length, "T619_SUMM_CNT_MISMATCH");
  if (!returns.length) errors.push("MISSING_RETURN_FORM");
  let form;
  for (const block of returns) {
    const ft = block.match(/^<(T4A|T5|T4|T5018)>[\s\S]*<\/\1>$/)?.[1];
    if (!ft) {
      errors.push("MISSING_OR_UNSUPPORTED_FORM");
      continue;
    }
    form ??= ft;
    if (ft !== form) errors.push("MIXED_RETURN_TYPES");
    const slips = fields(block, ft + "Slip");
    const summaries = fields(block, ft + "Summary");
    if (!slips.length || summaries.length !== 1) {
      errors.push("EXPECTED_SLIPS_AND_ONE_SUMMARY");
      continue;
    }
    const summary = summaries[0];
    checkCount(summary, "slp_cnt", slips.length, "ERR_SLIP_CNT");
    const reqAccount = ft === "T4" || ft === "T4A" ? "RP" : "RZ";
    const bnPattern = new RegExp("^\\d{9}" + reqAccount + "\\d{4}$");
    const accounts = [summary, ...slips].map(part => fields(part, "bn"));
    if (accounts.some(a => a.length !== 1 || !bnPattern.test(a[0]) || a[0] !== accounts[0][0])) {
      errors.push("BN15_FORM_MISMATCH:expected_" + reqAccount);
    }
    for (const sin of fields(block, "sin")) {
      if (sin !== "000000000" && (!/^\d{9}$/.test(sin) || /^[08]/.test(sin) || !luhnOk(sin))) {
        errors.push("SIN_INVALID");
      }
    }
    for (const [sTag, tTag] of PAIRS[ft]) {
      const amounts = slips.flatMap(slip => amountsFor(slip, sTag));
      const totals = amountsFor(summary, tTag);
      if (amounts.includes(null) || totals.includes(null)) {
        errors.push("INVALID_AMOUNT:" + tTag);
      } else if (amounts.reduce((a, b) => a + b, 0n) !== (totals[0] ?? 0n)) {
        errors.push("RECONCILE_MISMATCH:" + tTag);
      }
    }
    if (ft === "T5" && slips.some(s => fields(s, "rpt_tcd").includes("C"))) {
      const code = fields(summary, "rpt_tcd")[0];
      if (code !== "A" && code !== "C") {
        errors.push("T5_CANCEL_SUMMARY_RPT_TCD_INVALID:" + (code === "O" ? code : "unknown"));
      }
      warnings.push("T5_161_CANCEL_SUMMARY_CHECK");
    }
  }

  if (fields(xml, "rpt_tcd").includes("A")) warnings.push("CRA_CODE_73_CHECK_ORIGINAL_BEFORE_AMEND");
  return { errors, warnings };
}

function main(args) {
  const strict = args.includes("--strict");
  const positional = args.filter(a => a !== "--strict");
  if (positional.length > 1 || positional[0]?.startsWith("-")) {
    console.error("Usage: node scripts/verify-cra-xml.mjs [--strict] [file.xml|directory]");
    return 2;
  }
  const target = resolve(positional[0] ?? "fixtures");
  const isDir = statSync(target).isDirectory();
  const files = isDir
    ? readdirSync(target, { withFileTypes: true }).filter(f => f.isFile() && /\.xml$/i.test(f.name))
        .map(f => join(target, f.name)).sort()
    : [target];
  if (!files.length) {
    console.error("No XML files found in this directory.");
    return 2;
  }
  let failed = false;
  for (const file of files) {
    const { errors, warnings } = checkXml(file);
    if (errors.length) failed = true;
    const status = errors.length ? "FAIL" : warnings.length ? "WARN" : "PASS";
    console.log(`${status} | ${basename(file)} | errors=${JSON.stringify(errors)} | warnings=${JSON.stringify(warnings)}`);
  }
  return failed && (!isDir || strict) ? 1 : 0;
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch {
  console.error("Unable to read input. Expected a UTF-8 XML file or directory.");
  process.exitCode = 2;
}
