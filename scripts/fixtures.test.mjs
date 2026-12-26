import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const cwd = new URL("../", import.meta.url);
const read = name => readFileSync(new URL(name, cwd), "utf8");
const run = (script, ...args) => spawnSync(process.execPath, ["scripts/" + script + ".mjs", ...args], {cwd, encoding: "utf8"});
const verify = (...args) => run("verify-cra-xml", ...args);
const proof = "fixtures/t5_xsd_bypass_proof/";
const control = read(proof + "control.xml");
function scratch(t) {
  const dir = mkdtempSync(join(tmpdir(), "cra-fixture-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
function check(t, xml) {
  const path = join(scratch(t), "test.xml");
  writeFileSync(path, xml);
  return verify(path);
}

test("demo is nonrecursive and strict changes the exit, not the verdicts", () => {
  const demo = verify("fixtures");
  assert.equal(demo.status, 0);
  assert.deepEqual(demo.stdout.match(/^(PASS|FAIL|WARN)/gm), ["FAIL", "FAIL", "PASS", "PASS", "WARN"]);
  assert.doesNotMatch(demo.stdout, /\d{9}/);
  const strict = verify("--strict", "fixtures");
  assert.equal(strict.status, 1);
  assert.equal(strict.stdout, demo.stdout);
});

test("single files distinguish errors, warnings and clean returns", () => {
  assert.equal(verify("fixtures/pass_t4_clean.xml").status, 0);
  assert.equal(verify("fixtures/fail_t4a_box048_t619.xml").status, 1);
  const warning = verify("--strict", "fixtures/warn_t5_code73_amend.xml");
  assert.equal(warning.status, 0);
  assert.match(warning.stdout, /^WARN .*CRA_CODE_73/);
});

test("T5 control passes and all four mutations produce the intended diagnostics", () => {
  const r = verify("--strict", proof);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /^PASS \| control\.xml/m);
  assert.match(r.stdout, /amt\.xml.*RECONCILE_MISMATCH:tot_cdn_int_amt/);
  assert.match(r.stdout, /slips\.xml.*ERR_SLIP_CNT:2!=1/);
  assert.match(r.stdout, /summ\.xml.*T619_SUMM_CNT_MISMATCH:2!=1/);
  assert.match(r.stdout, /status\.xml.*T5_CANCEL_SUMMARY_RPT_TCD_INVALID:O.*T5_161/);
});

test("each return reconciles against its own summary", t => {
  const block = control.match(/<Return>[\s\S]*?<\/Return>/)[0];
  const two = second => control.replace("<summ_cnt>1", "<summ_cnt>2").replace(block, block + second);
  assert.equal(check(t, two(block)).status, 0);
  const r = check(t, two(block.replace("<tot_cdn_int_amt>500.00", "<tot_cdn_int_amt>500.01")));
  assert.equal(r.status, 1);
  assert.match(r.stdout, /RECONCILE_MISMATCH:tot_cdn_int_amt/);
});

test("mismatched tags, omitted counts and invalid or missing money fail", t => {
  for (const xml of [
    control.replace("</T5Summary>", "</T5Slip>"),
    control.replace(/<slp_cnt>.*?<\/slp_cnt>/, ""),
    control.replace(/<summ_cnt>.*?<\/summ_cnt>/, ""),
    control.replace(/<tot_cdn_int_amt>.*?<\/tot_cdn_int_amt>/, ""),
    control.replace("<tot_cdn_int_amt>500.00", "<tot_cdn_int_amt>500.001"),
    control.replace("<cdn_int_amt>500.00", "<cdn_int_amt>bad"),
  ]) assert.equal(check(t, xml).status, 1);
});

test("unsupported flags, unreadable inputs, empty folders and invalid UTF-8 exit 2", t => {
  const dir = scratch(t);
  assert.equal(verify("--strcit", "fixtures").status, 2);
  assert.equal(verify(dir).status, 2);
  assert.equal(verify(join(dir,"absent.xml")).status, 2);
  assert.equal(check(t, Buffer.from([0xff])).status, 2);
});

test("CSV keeps only the rejected return and omits filer IDs", () => {
  const r = run("filter-rejected-ift", "fixtures/sample_ift_submission_report.csv");
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Accepted .*: 2/);
  assert.match(r.stdout, /RETRY line 4 .*slp_cnt=12.*319,322,25,324/);
  assert.match(r.stdout, /RZ for T5\/T5018/);
  assert.match(r.stdout, /<summ_cnt> for retry XML = 1/);
  assert.doesNotMatch(r.stdout, /\d{9}/);
});

test("unknown CSV statuses cannot disappear silently", t => {
  const csv = join(scratch(t), "status.csv");
  writeFileSync(csv, read("fixtures/sample_ift_submission_report.csv").replace(/Rejected/i, "Pending"));
  const r = run("filter-rejected-ift", csv);
  assert.equal(r.status, 2);
  assert.equal(r.stdout, "");
});

test("current T4A and T5 totals reconcile and duplicate worksheet aliases fail", t => {
  const t4a = read("fixtures/pass_t4a_box048_clean.xml");
  const t5 = read("fixtures/warn_t5_code73_amend.xml");
  const duplicate = t4a.replace("</rpt_tot_fee_srvc_amt>", "</rpt_tot_fee_srvc_amt><tot_fee_or_oth_srvc_amt>27650.25</tot_fee_or_oth_srvc_amt>");
  assert.match(check(t, duplicate).stdout, /INVALID_AMOUNT:rpt_tot_fee_srvc_amt/);
  assert.match(check(t, t5.replace("<tot_actl_elg_dvamt>12000", "<tot_actl_elg_dvamt>12001")).stdout, /RECONCILE_MISMATCH:tot_actl_elg_dvamt/);
  assert.match(verify("fixtures/fail_t5_rz_dividend_amp.xml").stdout, /RECONCILE_MISMATCH:tot_actl_elg_dvamt/);
});
