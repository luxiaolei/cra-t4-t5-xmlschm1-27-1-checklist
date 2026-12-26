Synthetic T5 examples for local testing only. Never file these records.

The repository README includes separate CLI and XSD checks. Use the published
CRA xmlschm1-27-1 package for the schema step. Keep the extracted XSDs together.
A schema result alone cannot establish CRA acceptance.

Expected local preflight outcomes
control.xml | Baseline | PASS
amt.xml     | Box 13 summary increased from 500 to 900 | FAIL
slips.xml   | Slip count increased from 1 to 2 | FAIL
summ.xml    | Summary count increased from 1 to 2 | FAIL
status.xml  | Cancelled slip with original summary | FAIL plus warning
