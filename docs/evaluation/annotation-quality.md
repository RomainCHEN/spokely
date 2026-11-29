# Annotation quality probe

Generated: 2026-11-29T20:24:14.788Z

This is a regression probe for the cases from the product report, not a gold-standard corpus.

| Case | Groups | Expected links found | Content exact | Latency |
|---|---:|---:|---|---:|
| control-of | 2 | 2/2 | yes | 9662 ms |
| acronyms | 1 | 1/1 | yes | 5426 ms |
| take-it | 2 | 1/1 | yes | 4674 ms |
| context-shift | 3 | 2/2 | yes | 5867 ms |

Expected-link recall: **6/6**
Content exact: **4/4**
Function-word nuclei: **0**
Function-word group endings: **0**

Known limit: one model, one context pass and at most two review passes per chunk; no human expert labels or listener study.
