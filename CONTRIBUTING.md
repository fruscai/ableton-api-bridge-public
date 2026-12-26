# Contributing to Ableton API Bridge

Use a short synthetic clip to reproduce a selection or delivery issue. Compare the requested range with the planned range before testing in Live. Keep Live sets and recorded stems out of the report.

From the repository root, run the following check in a POSIX shell.

```sh
node test.js && python3 -B -m unittest test_color_clip_groups
python3 -B test_delivery.py
python3 -B test_null_compare.py
```

## What to include in a change

Add a case for an existing output file. Verify that its bytes stay unchanged when preparation refuses the write.

Include the revision you tested and the first failing step. See [setup and troubleshooting](README.md) and [security guidance](SECURITY.md).
