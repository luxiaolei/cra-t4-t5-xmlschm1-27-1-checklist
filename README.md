# CRA 2027V2 (`xmlschm1-27-1`) T619 + T4 / T4A / T5 / T5008 / T5018 Checklist & Fixtures

> **Browser-local tool (0 bytes uploaded):** [https://wisebase.si/canslip/](https://wisebase.si/canslip/) — single-file diagnostics, repaired `xmlschm1-27-1` (`T4/T4A/T5/T5008 2027V2/T5018`) XML export, and SHA-256 report stay free.

## Local Synthetic Fixtures & CLI Pre-Check (`0` External Dependencies)

Requires Node.js `>= 20` (zero `npm` dependencies). Reproduce the top CRA `xmlschm1-27-1` rejection triggers and `Code 73` review warnings locally with zero real SINs or client data:

```bash
git clone https://github.com/luxiaolei/cra-t4-t5-xmlschm1-27-1-checklist.git && cd cra-t4-t5-xmlschm1-27-1-checklist

# Scan mixed pass/warn/fail synthetic demo fixtures (exits 0 by default)
node scripts/verify-cra-xml.mjs fixtures/

# Single-file or CI strict mode (exits 1 when any FAIL is detected)
node scripts/verify-cra-xml.mjs fixtures/fail_t4a_box048_t619.xml
node scripts/verify-cra-xml.mjs fixtures/pass_t4_clean.xml
node scripts/verify-cra-xml.mjs --strict fixtures/
```

> **Scope & exit codes:** `scripts/verify-cra-xml.mjs` is a lightweight synthetic-fixture pre-check (exit `0` when all checked files pass or when scanning a mixed demo directory without `--strict`; exit `1` when a single file or `--strict` run finds `FAIL`). Full `T5018` field reconciliation, `BN15` Luhn Mod-10 check digits, `T5008 Box 20` ACB/ISO-4217 guards, CSV-to-XML conversion, and non-destructive repair run browser-locally in [CanSlip](https://wisebase.si/canslip/).

| Fixture File | Triggered Case | Expected Verdict |
|---|---|---|
| `fixtures/fail_t4a_box048_t619.xml` | Legacy `<trnmtr_nbr>`, empty `<init/>`, `0.00` optional `OTH_INFO`/`T4A_AMT`, `RZ` vs `RP` BN15, Box 048 summary mismatch, invalid SIN `046454286` | `FAIL` |
| `fixtures/fail_t5_rz_dividend_amp.xml` | Unescaped `&` in `<BUS_NM>`, `0.00` optional `<actl_dvnd_amt>`, `RP` vs `RZ` BN15, Box 24 eligible dividend mismatch | `FAIL` |
| `fixtures/warn_t5_code73_amend.xml` | Valid `xmlschm1-27-1` structure with `<rpt_tcd>A</rpt_tcd>` (`CRA Code 73` review guard: verify accepted Original `O` receipt before submitting) | `WARN` |
| `fixtures/pass_t4a_box048_clean.xml` | Repaired `T4A` submission (`bn15` T619, stripped empty/zero tags, `BigInt` Box 048 match) | `PASS` |
| `fixtures/pass_t4_clean.xml` | Clean `T4` submission with Box 45 dental codes and `BigInt` cent tie-out | `PASS` |

### Fixture B: CRA IFT Submission Filing Report CSV (`319 / 322 / 25 / 324` Retry Filter)

Reconcile a mixed-status CRA Submission Filing Report CSV without re-uploading already-accepted returns (`T619 <summ_cnt>` counts rejected returns only, never individual slips):

```bash
node scripts/filter-rejected-ift.mjs fixtures/sample_ift_submission_report.csv
```

- `Accepted` rows (`2` returns) -> leave out of the retry `.xml`
- `Rejected` row (`555000111RP0001`, T5, `12` slips) -> rebuild ONLY this return with `15`-char `RZ` account (`319`) and `rpt_tcd=O` (`322`), setting `<summ_cnt>1</summ_cnt>` and `<slp_cnt>12</slp_cnt>` (`324`)

### Fixture C: 4 Broken T5 XML Files That Pass CRA's Official 2027 XSD (`xmllint --schema T619_T5.xsd`)

Official CRA XSD only validates XML tag structure. All four broken files in `fixtures/t5_xsd_bypass_proof/` pass `xmllint --noout --schema "SchemasEFV-Published - 2027/T619_T5.xsd"` cleanly yet fail CRA filing rules locally:

```bash
node scripts/verify-cra-xml.mjs fixtures/t5_xsd_bypass_proof/
```

| File | Synthetic Mutation | CRA `T619_T5.xsd` | `verify-cra-xml.mjs` / CanSlip |
|---|---|---|---|
| `fixtures/t5_xsd_bypass_proof/control.xml` | Clean baseline T5 return (`500.00` Box 13) | `PASS` | `PASS` |
| `fixtures/t5_xsd_bypass_proof/amt.xml` | Box 13 `<tot_cdn_int_amt>` `500.00` -> `900.00` | `PASS` | `FAIL` (`RECONCILE_MISMATCH:tot_cdn_int_amt`) |
| `fixtures/t5_xsd_bypass_proof/slips.xml` | `<slp_cnt>` `1` -> `2` | `PASS` | `FAIL` (`ERR_SLIP_CNT:2!=1`) |
| `fixtures/t5_xsd_bypass_proof/summ.xml` | `<T619><summ_cnt>` `1` -> `2` | `PASS` | `FAIL` (`T619_SUMM_CNT_MISMATCH:2!=1`) |
| `fixtures/t5_xsd_bypass_proof/status.xml` | Slip `<rpt_tcd>` `O` -> `C` while `<T5Summary>` remains `O` | `PASS` | `FAIL` (`T5_CANCEL_SUMMARY_RPT_TCD_INVALID:O` + `WARN T5_161_CANCEL_SUMMARY_CHECK`) |



Technical schema reference and pre-flight validation checklist for Canada Revenue Agency (CRA) Internet File Transfer (IFT) submissions under **`xmlschm1-27-1`** for Tax Year 2026 information returns filed in 2027.

Target accounting and payroll exports include QuickBooks, Sage 50, Simply Accounting, ADP, Dayforce, Acomba, and legacy ERP XML pipelines migrating off deprecated schema **`1-26-3`** and `lemmcommontypes.xsd`.

---

## 1. CRA Schema Cutoff Timeline & Statutory Penalties

### Migration & Filing Deadlines (TY2026 Filed in 2027)

| Date | Milestone | Operational Impact |
|---|---|---|
| **Dec 22, 2026** | Legacy schema `1-26-3` cutoff | CRA stops accepting the 2026 `T619` envelope and deprecated `lemmcommontypes.xsd` schemas. Legacy `<trnmtr_nbr>` submissions are rejected. |
| **Jan 11, 2027** | **`xmlschm1-27-1`** activation | CRA Internet File Transfer switches to `xmlschm1-27-1` (`2027 T619` + `simple.xsd` / `complex.xsd`). |
| **Mar 1, 2027** | Statutory filing deadline | TY2026 `T4`, `T4A`, and `T5` filing deadline (rolled from Sunday, Feb 28, 2027). |

### CRA Electronic Filing & Format Penalties (`ITA s. 162(7.02)`)

Any filer submitting more than **5 slips** (`>= 6` returns) of a single return type must file electronically. Paper submissions or rejected XML files missing the deadline incur penalties per return type:

| Number of Slips (Per Return Type) | Penalty (`CAD`) |
|---|---|
| **6 to 50** | **$125** |
| **51 to 250** | **$250** |
| **251 to 500** | **$500** |
| **501 to 2,500** | **$1,500** |
| **2,501 or more** | **$2,500** |

Additional CRA assessments under the Income Tax Act:
- **Late filing (`ITA s. 162(7)`)**: `$100 CAD` flat for 1 to 5 slips; `$5/day` to `$75/day` (up to 100 days) for larger batches, capped between `$500` and `$7,500 CAD`.
- **Missing or invalid SIN / BN (`ITA s. 162(5)`)**: `$100 CAD` per failure when reasonable effort to obtain the identifier is not documented.

### Browser-Local Tooling & Paid Firm Passes (Optional)

Single-file checks, repaired `xmlschm1-27-1` XML export, and SHA-256 reports remain free at [wisebase.si/canslip/](https://wisebase.si/canslip/) (14-day full refund on paid passes):

| Tier | Included | Price & Checkout |
|---|---|---|
| **Single-Season Solo Pass** | Batch exports, field diffs & SIN-masked handoffs (`1` preparer, up to `3` workstations) | [CA$29 / season](https://wisebase.si/canslip/checkout/?tier=season) |
| **CPA Multi-BN Season** | Unlimited BNs, firm batch audit, diff CSV & SIN-masked SHA-256 handoff (`T5008 2027V2` included) | [US$149 / season](https://wisebase.si/canslip/checkout/?tier=firm) |
| **Cross-Border CPA Firm Pack** | CanSlip `2027V2` (`T4/T4A/T5/T5008/T5018`) + IBKR ZeroTax Wasm multi-account ACB & FBAR templates | [US$299 / firm](https://wisebase.si/canslip/checkout/?tier=crossborder) |
| **Async Legacy-CSV Remediation** | Async legacy CSV to `xmlschm1-27-1` mapping & audit (synthetic or SIN-redacted sample only) | [US$590 / engagement](https://wisebase.si/canslip/checkout/?tier=remediation) |

---

## 2. XML Envelope Structure & `T619` Transmitter Header

### Root Envelope Rules

```xml
<?xml version="1.0" encoding="UTF-8"?>
<Submission xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <T619>...</T619>
  <Return>
    <T4>...</T4> <!-- Single return type per file: T4 | T4A | T5 | T5018 -->
  </Return>
</Submission>
```

- **No mixed return types:** A single `.xml` submission must contain only one slip schema (`T4`, `T4A`, `T5`, or `T5018`).
- **Multi-employer batches:** Multiple `<Return>` nodes of the same return type are permitted in one file if `BigInt(returns.length) === BigInt(T619.summ_cnt)`.

### Required `<T619>` Nodes (`xmlschm1-27-1`)

| Node / Field | Constraint | Notes |
|---|---|---|
| `<TransmitterAccountNumber><bn15>` | 15-char BN | Required for MyBA / Web Access Code (WAC) portal uploads. |
| `<TransmitterRepID><RepID>` | 1 to 7 uppercase alphanumeric | Required for Represent a Client (RAC) accounting firm uploads. |
| `<sbmt_ref_id>` | 1 to 8 uppercase alphanumeric | No spaces or hyphens; bound to 2027 IFT confirmation emails. |
| `<summ_cnt>` | 1 to 6 digits | Must match the count of `<Return>` blocks (`BigInt`). |
| `<lang_cd>` | `E` or `F` | CRA correspondence language (`E` English, `F` French). |
| `<TransmitterName><l1_nm>` | `<= 35` chars | Transmitter legal or firm name. |
| `<TransmitterCountryCode>` | `CAN` or ISO-3166 alpha-3 | Three-letter country code. |
| `<CNTC>` | Contact block | `cntc_nm`, `cntc_area_cd` (3 digits), `cntc_phn_nbr` (`NNN-NNNN`), `cntc_email_area`. |

---

## 3. `BigInt` Integer-Cent Tie-Out Verification (`T4 / T4A / T5 / T5018`)

### Fixed-Point Cents Arithmetic (`1 CAD = 100n`)

Never accumulate slip amounts with IEEE-754 floating-point `Number`, which introduces sub-cent drift across large payroll batches. Convert every formatted amount to integer cents (`bigint`) before summing:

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

### Slip-to-Summary Tie-Out Field Pairs

#### `T4` (`RP` Payroll Account)
Required nodes: `<T4Slip>` (`EMPE_NM[snm,gvn_nm]`, `sin`, `bn`, `cpp_qpp_xmpt_cd`, `ei_xmpt_cd`, `empt_prov_cd`, `empr_dntl_ben_rpt_cd` [Box 45: `1..5`], `rpt_tcd` [`O|A|C`], `T4_AMT`, `OTH_INFO` [includes 2027 Code 96 `elg_prsnl_spprt_wrkr_inc_amt`]) and `<T4Summary>` (`bn`, `EMPR_NM`, `EMPR_ADDR`, `CNTC`, `tx_yr`, `slp_cnt`, `rpt_tcd`, `T4_TAMT`).

| Slip Tag (`T4Slip`) | Summary Tag (`T4Summary`) |
|---|---|
| `empt_incamt` | `tot_empt_incamt` |
| `cpp_cntrb_amt` | `tot_empe_cpp_amt` |
| `cppe_cntrb_amt` | `tot_empe_cppe_amt` |
| `empe_eip_amt` | `tot_empe_eip_amt` |
| `itx_ddct_amt` | `tot_itx_ddct_amt` |
| `rpp_cntrb_amt` | `tot_rpp_cntrb_amt` |
| `pens_adj_amt` | `tot_pens_adj_amt` |

#### `T4A` (`RP` Payroll Account)
Required nodes: `<T4ASlip>` (`RCPNT_NM` mutually exclusive with `CORP_PTNRP_NM`, `sin`/`rcpnt_bn`, `bn`, `payr_dntl_ben_rpt_cd` [Box 015], `rpt_tcd`, `T4A_AMT`, `OTH_INFO` [max 12 entries per slip, no duplicate codes]) and `<T4ASummary>` (`bn`, `PAYR_NM`, `PAYR_ADDR`, `CNTC`, `tx_yr`, `slp_cnt`, `rpt_tcd`, `T4A_TAMT`).

| Slip Tag (`T4ASlip`) | Summary Tag (`T4ASummary`) |
|---|---|
| `pens_spran_amt` | `tot_pens_spran_amt` |
| `lsp_amt` | `tot_lsp_amt` |
| `self_empl_cmsn_amt` | `tot_self_empl_cmsn_amt` |
| `itx_ddct_amt` | `tot_itx_ddct_amt` |
| `ann_amt` | `tot_ann_amt` |
| `fee_or_oth_srvc_amt` (Box 048) | `tot_fee_or_oth_srvc_amt` |
| `Sum(OTH_INFO/*)` | `tot_oth_info_amt` |

#### `T5` (`RZ` Investment / Dividend Account)
Required nodes: `<T5Slip>` (`RCPNT_NM` mutually exclusive with `BUS_NM`, `sin`/`slp_rcpnt_bn` [2027 supports 9 or 15 chars], `rcpnt_tcd` [`1..5`], `fgn_crcy_ind` [required `CAD` or ISO currency, never empty or `XXX`], `rpt_tcd`, `T5_AMT`) and `<T5Summary>` (`bn`, `FILR_NM`, `FILR_ADDR`, `CNTC`, `tx_yr`, `slp_cnt`, `rpt_tcd`, `T5_TAMT`).

| Slip Tag (`T5Slip`) | Summary Tag (`T5Summary`) |
|---|---|
| `actl_dvnd_amt` | `tot_actl_dvnd_amt` |
| `tx_dvnd_amt` | `tot_tx_dvnd_amt` |
| `dvnd_tx_cr_amt` | `tot_dvnd_tx_cr_amt` |
| `cdn_int_amt` | `tot_cdn_int_amt` |
| `elig_dvnd_amt` | `tot_elig_dvnd_amt` |
| `tx_elig_dvnd_amt` | `tot_tx_elig_dvnd_amt` |
| `elig_dvnd_tx_cr_amt` | `tot_elig_dvnd_tx_cr_amt` |

#### `T5018` (`RZ` Contract Payments Account)
Required nodes: `<T5018Slip>` (`RCPNT_NM` or `CORP_PTNRP_NM`, `sin` [use `000000000` if unavailable], `rcpnt_bn` [use `000000000RC0000` or `000000000RT0000` if unavailable], `rcpnt_tcd`, `bn`, `sbctrcr_amt` [Box 22], `rpt_tcd`) and `<T5018Summary>` (`bn`, `PAYR_NM`, `PAYR_ADDR`, `CNTC`, `PRD_END_DT[dy,mo,yr]`, `slp_cnt` [Box 80], `tot_sbctrcr_amt` [Box 82], `rpt_tcd`).

| Slip Tag (`T5018Slip`) | Summary Tag (`T5018Summary`) |
|---|---|
| `sbctrcr_amt` (Box 22) | `tot_sbctrcr_amt` (Box 82) |

---

## 4. 9-Digit `SIN` Luhn & 15-Character `BN` (`RP`/`RZ`) Rules

### 9-Digit Social Insurance Number (`SIN`) Validation
1. Strip whitespace and hyphens, then assert `/^\d{9}$/`.
2. **Statutory zero placeholder (`000000000`)**: Permit for `T5018` and institutional `T5` recipients; emit a verification warning on `T4` slips to check employee records.
3. **Leading-digit guards**: Reject non-all-zero values starting with `0` or `8` (commonly a 9-digit BN root entered in the SIN field). Flag values starting with `9` as temporary-resident SINs so work permit expiry dates can be checked.
4. **Luhn Mod-10 check digit**: Multiply digits `1..9` by weights `[1, 2, 1, 2, 1, 2, 1, 2, 1]`. For any product `> 9`, subtract `9`. Sum all 9 adjusted digits and verify `sum % 10 === 0`.

### 15-Character Business Number (`BN15`) Validation
1. Match strict uppercase pattern: `/^[178]\d{8}(RP|RZ)(?!0000)\d{4}$/`.
2. **9-digit BN root**: Must begin with `1`, `7`, or `8` and pass the same Luhn Mod-10 check digit algorithm.
3. **4-digit account suffix**: Reject `0000` on filer/employer BNs.
4. **Subcontractor `rcpnt_bn` exception (`T5018` / `T4A`)**: Also allow `RT` / `RC` program codes and statutory zero placeholders matching `000000000(RP|RZ|RT|RC)0000`.
5. **Return-type program ownership**:
   - `T4` and `T4A` require program code **`RP`**.
   - `T5` and `T5018` require program code **`RZ`**.
   - Every `Slip.bn` within a `<Return>` block must equal `Summary.bn`.

---

## 5. Six Breaking `xmlschm1-27-1` Changes (vs `1-26-3`)

- [ ] **1. Required `T619` `sbmt_ref_id` / `lang_cd` and removal of legacy `trnmtr_nbr`:** Legacy tags `<trnmtr_nbr>MM######</trnmtr_nbr>`, `<trnmtr_tcd>`, and `<TRNMTR_ADDR>` are removed from the XSD; leaving them in the XML triggers immediate batch rejection. Migrate to `<TransmitterAccountNumber><bn15>` or `<TransmitterRepID><RepID>`, supply an 8-character alphanumeric `<sbmt_ref_id>` (bound to 2027 IFT confirmation emails), and set `<lang_cd>` (`E` or `F`).
- [ ] **2. Mandatory omission of zero-value and empty optional tags:** Blank nodes (such as `<addr_l2_txt></addr_l2_txt>` or `<init/>`) and optional monetary fields set to `0.00` cause gateway rejections. Strip empty strings and `0n` optional amount tags recursively during serialization, retaining only `minOccurs="1"` elements.
- [ ] **3. XML entity escaping (`& < > " '`) and UTF-8 code-point truncation:** Canadian business names frequently contain `&` (such as `A & B Ltd.`) and French accented characters (`É`, `ç`, `à`). Truncate strings by Unicode code point to XSD field limits (`snm <= 20`, `l1_nm <= 30`) before escaping `& < > " '` to `&amp; &lt; &gt; &quot; &apos;`, preventing mid-entity truncation and `CP1252` encoding failures.
- [ ] **4. Unformatted fixed two-decimal amounts:** Strip `$`, thousand-separator commas, spaces, and French decimal commas (`1 234,50` -> `1234.50`), reject negative values, serialize strictly as `^\d+\.\d{2}$`, and verify max digit lengths (`11` chars for slip boxes, `13` to `15` chars for summary totals).
- [ ] **5. 2027 required boxes and individual vs entity mutual-exclusion locks:** Block `T4` slips missing Box 45 dental coverage (`1..5`) or carrying out-of-range Code 96 values; block `T4A` / `T5` / `T5018` slips outputting both `<RCPNT_NM>` and `<CORP_PTNRP_NM>` / `<BUS_NM>`; block submissions mixing `Original (O)` and `Amended (A)` slips in the same file.
- [ ] **6. CRA Code 73 (`No original return to amend`) review guard:** When submitting `Amended (A)` returns (especially T5/T4A), Code 73 triggers a CRA review rather than a schema rejection. Verify the Original (`O`) confirmation receipt for the exact same `BN15`, form type, and tax year — never flip `rpt_tcd` from `A` back to `O` as a workaround.

---

## 6. PIPEDA Data Handling & Local Audit Trail

Raw `T4`, `T4A`, `T5`, and `T5018` files contain unmasked employee SINs, home addresses, and compensation totals governed by Canadian **PIPEDA** privacy obligations. Keep parsing, Luhn validation, and `BigInt` tie-outs in browser memory or air-gapped local tooling with zero server transmission, and compute a local `SHA-256` digest (`crypto.subtle.digest("SHA-256", bytes)`) over the serialized UTF-8 `.xml` output alongside `sbmt_ref_id` and `slp_cnt` totals for filing sign-off.

Browser-local zero-upload preflight and validation tool:

[https://wisebase.si/canslip/](https://wisebase.si/canslip/)
