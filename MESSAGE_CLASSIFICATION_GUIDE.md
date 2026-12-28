# Message review

New real inbox items await manual review without model processing. The fictional sandbox uses rules for request language, deliverable terms, known threads, updates, answers, promotions, acknowledgments and suspicious instructions. Scores describe rules and are not calibrated probabilities. Ambiguous items stay available for review. The freelancer can correct the category and must explicitly select messages. The optional semantic helper is not automatically called on private messages.

Run python evaluate_intake.py from backend. This run used 252 synthetic variations of 42 patterns in English, Hindi and Hinglish. Each label has 36 examples. Formatting variants and known-thread flags are deliberately controlled. These are regression checks, not a representative inbox benchmark.

| Class | TP | FP | FN | Precision | Recall | F1 | False positive rate |
|---|---:|---:|---:|---:|---:|---:|---:|
| New project |30|0|6|1.000|.833|.909|0|
| Update |30|0|6|1.000|.833|.909|0|
| Questionnaire answer |30|0|6|1.000|.833|.909|0|
| General inquiry |30|0|6|1.000|.833|.909|0|
| Personal |30|0|6|1.000|.833|.909|0|
| Promotion |30|0|6|1.000|.833|.909|0|
| Uncertain |36|36|0|.500|1.000|.667|.167|

216 of 252 matched the intended category in 4.06 ms total on one local run. All 36 errors went to Uncertain. Indirect requests and short replies still need human judgment. No real customer data, paid inference, training or automatic delivery was used.
