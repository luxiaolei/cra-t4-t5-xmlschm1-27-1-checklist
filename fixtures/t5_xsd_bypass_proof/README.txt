Synthetic T5 preflight examples | Local checks only | Never file these test records.
Schema package https://www.canada.ca/content/dam/cra-arc/serv-info/eservices/xmlschm1-27-1.zip
Extract the archive. From the sample directory run the command below for each file, adjusting the schema path.
xmllint --noout --schema "SchemasEFV-Published - 2027/T619_T5.xsd" control.xml
Compare each original file in CanSlip before applying any fixes. XSD validation does not establish CRA acceptance.

control.xml | Baseline | XSD PASS | CanSlip PASS 
amt.xml | Box 13 total 500 to 900 | XSD PASS | CanSlip FAIL FAIL ERR_RECONCILE
slips.xml | T5 slip count 1 to 2 | XSD PASS | CanSlip FAIL FAIL ERR_SLIP_CNT
summ.xml | T619 summary count 1 to 2 | XSD PASS | CanSlip FAIL FAIL T619_SUMM_CNT_MISMATCH
status.xml | Slip O to C with summary O | XSD PASS | CanSlip FAIL FAIL T5_CANCEL_SUMMARY_RPT_TCD_INVALID, WARN T5_161_CANCEL_SUMMARY_CHECK
