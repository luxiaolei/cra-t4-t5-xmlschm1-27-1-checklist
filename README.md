# CRA XML preflight checklist and synthetic fixtures · `xmlschm1-27-1`

Check selected T619, T4, T4A, T5 and T5018 totals locally with Node.js 20+. This repository includes synthetic examples and a small CLI. No installation or account is needed. **Never file the fixtures.**

## Quick start

```sh
git clone https://github.com/luxiaolei/cra-t4-t5-xmlschm1-27-1-checklist.git
cd cra-t4-t5-xmlschm1-27-1-checklist
node --test --test-reporter=spec
node scripts/verify-cra-xml.mjs fixtures/
node scripts/verify-cra-xml.mjs fixtures/pass_t4_clean.xml
```

The first scan prints two FAIL, two PASS and one WARN. Directory mode is for exploring examples. It checks only XML files directly inside the named directory, in filename order.

| Mode | Exit 0 | Exit 1 | Exit 2 |
|---|---|---|---|
| Single XML file | PASS or WARN | FAIL | Usage, read or UTF-8 error |
| Directory | Scan completed, including any FAIL | — | Invalid input or no XML files |
| Directory with `--strict` | PASS or WARN only | Any FAIL | Invalid input or no XML files |

Run these **individually** to see the two exit-1 paths.

```sh
node scripts/verify-cra-xml.mjs fixtures/fail_t4a_box048_t619.xml
node scripts/verify-cra-xml.mjs --strict fixtures/
```

The CLI recognizes the simple unprefixed tags and envelope used here. It checks selected fields and amounts, skips many filing rules and has no schema engine or filing connection. Keep client data and identifying filenames out of shared logs. The CLI prints basenames and error codes.

### Fixture A · Slip and summary checks

| File in `fixtures/` | What to look for | Verdict |
|---|---|---|
| `fail_t4a_box048_t619.xml` | Legacy transmitter field, empty tag, optional zero amounts, account type, SIN and Box 048 total | FAIL |
| `fail_t5_rz_dividend_amp.xml` | Unescaped ampersand, account type, optional zero and Box 24 total | FAIL |
| `pass_t4_clean.xml` | Two T4 slips and four exact cent totals | PASS |
| `pass_t4a_box048_clean.xml` | Two service amounts matching the Box 048 summary | PASS |
| `warn_t5_code73_amend.xml` | Amendment flag. Review the original receipt. The CLI cannot query CRA history. | WARN |

### Fixture B · Rejected returns in a synthetic filing report

```sh
node scripts/filter-rejected-ift.mjs fixtures/sample_ift_submission_report.csv
```

The sample has two accepted T4 rows and one rejected T5 row with 12 slips. Only line 4 is marked for review, with codes 319, 322, 25 and 324. For that one T5 return, the example retry counts are `summ_cnt=1` and `slp_cnt=12`. The script prints a review list only. It expects the sample CSV layout, a single physical line per record and Accepted or Rejected statuses. Check the actual filing report before preparing another file.

### Fixture C · Four T5 changes that require cross-field checks

```sh
node scripts/verify-cra-xml.mjs fixtures/t5_xsd_bypass_proof/
```

| File | Change from control | Local result |
|---|---|---|
| `control.xml` | One slip with $500.00 interest | PASS |
| `amt.xml` | Summary interest increased to $900.00 | FAIL · `RECONCILE_MISMATCH:tot_cdn_int_amt` |
| `slips.xml` | Two slips declared, one present | FAIL · `ERR_SLIP_CNT:2!=1` |
| `summ.xml` | Two summaries declared, one present | FAIL · `T619_SUMM_CNT_MISMATCH:2!=1` |
| `status.xml` | Slip changed to C, summary remains O | FAIL · `T5_CANCEL_SUMMARY_RPT_TCD_INVALID:O` plus a review warning |

For an independent schema check, extract the [CRA schema package](https://www.canada.ca/en/revenue-agency/services/e-services/filing-information-returns-electronically-t4-t5-other-types-returns-overview/filing-information-returns-electronically-t4-t5-other-types-returns-what-you-should-know-before.html) with its included files together. Set `XSD` to the extracted `T619_T5.xsd` path. The XSD and `xmllint` are separate prerequisites for this optional step.

```sh
for f in fixtures/t5_xsd_bypass_proof/*.xml; do
  xmllint --nonet --noout --schema "${XSD:?Set XSD to T619_T5.xsd}" "$f" || exit 1
done
```

Schema validation, fixture checks and CRA acceptance answer different questions. Keep the receipt for any actual submission.

## Preflight checklist

Start with the [CRA IFT reference guide](https://www.canada.ca/en/revenue-agency/services/e-services/filing-information-returns-electronically-t4-t5-other-types-returns-overview/ift-referenceguide.html) and [2027 T619 specification](https://www.canada.ca/en/revenue-agency/services/e-services/filing-information-returns-electronically-t4-t5-other-types-returns-overview/t619-2027.html). CRA lists January 11, 2027 for acceptance of the 2027 T619. Individual form revisions differ.

- [ ] Match the transmitter identifier to the filing portal. Check the account or RepID in T619 separately from each filer account.
- [ ] Check the submission reference (up to eight alphanumeric characters), contact block and language. Count summaries across the submission. Use one return type per file.
- [ ] Reconcile each return separately. Count its slips and compare filer accounts and summary amounts within that return. Keep cents as integers and reject malformed amounts.
- [ ] Omit unused optional fields, escape XML text and review original, amended and cancelled statuses. Verify any identifier placeholders against the form instructions.
- [ ] Validate against the appropriate published XSD. Review form-specific rules, filing dates and portal results separately. This checklist is an engineering aid.

### Selected fields checked by the CLI

| Form and CRA specification | Slip → summary |
|---|---|
| [T4](https://www.canada.ca/en/revenue-agency/services/e-services/filing-information-returns-electronically-t4-t5-other-types-returns-overview/t619-2027/t4-2027.html) · RP | `empt_incamt` → `tot_empt_incamt`, `cpp_cntrb_amt` → `tot_empe_cpp_amt`, `empe_eip_amt` → `tot_empe_eip_amt`, `itx_ddct_amt` → `tot_itx_ddct_amt` |
| [T4A](https://www.canada.ca/en/revenue-agency/services/e-services/filing-information-returns-electronically-t4-t5-other-types-returns-overview/t619-2027/t4a-2027.html) · RP | `fee_or_oth_srvc_amt` → `rpt_tot_fee_srvc_amt` (Box 048) |
| [T5](https://www.canada.ca/en/revenue-agency/services/e-services/filing-information-returns-electronically-t4-t5-other-types-returns-overview/t619-2027/t5-2027.html) · RZ | `cdn_int_amt` → `tot_cdn_int_amt`, dividends and tax credits including `actl_elg_dvamt` → `tot_actl_elg_dvamt` |
| [T5018](https://www.canada.ca/en/revenue-agency/services/e-services/filing-information-returns-electronically-t4-t5-other-types-returns-overview/t619-2027/t5018-2027.html) · RZ | `sbctrcr_amt` → `tot_sbctrcr_amt` |

The [verifier](scripts/verify-cra-xml.mjs) lists all checked pairs. It reads older worksheet aliases in the failing examples. T5008, full BN validation, CSV conversion and repair are outside this XML CLI.

### Integer-cent example for extracted fields

```ts
export const toCents = (raw: string): bigint => {
  const m = raw.trim().match(/^(\d+)(?:\.(\d{1,2}))?$/);
  if (!m) throw new Error("ERR_AMOUNT_FORMAT");
  return BigInt(m[1]) * 100n + BigInt((m[2] ?? "").padEnd(2, "0"));
};

export const verifySummary = (
  slips: Record<string, string>[],
  summary: Record<string, string>,
  pairs: [string, string][]
) => {
  if (BigInt(slips.length) !== BigInt(summary.slp_cnt)) {
    throw new Error("ERR_SLIP_CNT");
  }
  for (const [slipTag, totTag] of pairs) {
    const sumSlips = slips.reduce(
      (acc, s) => acc + toCents(s[slipTag] ?? "0.00"),
      0n
    );
    const sumTarget = toCents(summary[totTag] ?? "0.00");
    if (sumSlips !== sumTarget) {
      throw new Error(
        `ERR_RECONCILE:${totTag}:diffCents=${(sumSlips - sumTarget).toString()}`
      );
    }
  }
};
```

## Optional browser tool and paid services

[CanSlip](https://wisebase.si/canslip/) offers free single-file checks, repaired XML export and SHA-256 reports. The paid options are separate from this repository.

| Tier | Included | Price & Checkout |
|---|---|---|
| **Single-Season Solo Pass** | Batch exports, field diffs & SIN-masked handoffs (1 preparer, up to 3 workstations) | [CA$29 / season](https://wisebase.si/canslip/checkout/?tier=season) |
| **CPA Multi-BN Season** | Unlimited BNs, firm batch audit, diff CSV & SIN-masked SHA-256 handoff (`T5008 2027V2` included) | [US$149 / season](https://wisebase.si/canslip/checkout/?tier=firm) |
| **Cross-Border CPA Firm Pack** | CanSlip `2027V2` (`T4/T4A/T5/T5008/T5018`) + IBKR ZeroTax Wasm multi-account ACB & FBAR templates | [US$299 / firm](https://wisebase.si/canslip/checkout/?tier=crossborder) |
| **Async Legacy-CSV Remediation** | Async legacy CSV to `xmlschm1-27-1` mapping & audit (synthetic or SIN-redacted sample only) | [US$590 / engagement](https://wisebase.si/canslip/checkout/?tier=remediation) |

For product support, contact [tools@intellifin.org](mailto:tools@intellifin.org). Use synthetic examples and keep client identifiers out of email.
