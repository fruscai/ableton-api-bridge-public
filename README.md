# Ableton API Bridge

A local prototype to insert one synthetic WAV into a disposable Ableton Live set and read the result back. A separate delivery checker inspects rendered WAVs against a supplied manifest. Neither tool renders or delivers a mix.

## Get the public source

```sh
git clone https://github.com/fruscai/ableton-api-bridge-public.git
cd ableton-api-bridge-public
```

Start with the offline checks below. Node.js and Python 3.11+ are required for the supplied scripts; FFmpeg is required for the loudness measurement test. Ableton Live and Max for Live are only needed for the separate, authorized desktop probe. This is a source prototype, not a packaged plug-in or a working stem export utility.

## Start here

- `gate.js` prepares the fixture without overwriting, validates the exact local paths and acquires a one-shot receipt.
- `probe.js` checks the saved stopped set, creates one audio track and inserts the WAV at beat zero. It reads back the clip, warp, device chain, tempo and fader.
- `bridge-probe.maxpat` is the visual Max patch source. It is not an installed device and is unconfigured by default.
- `fixture.js` generates 4,800 frames of synthetic stereo 48 kHz / 24-bit PCM. No audio assets are tracked.
- `delivery.py` reads a manifest and local WAVs, checks exact file provenance, matching lengths, format, peak, silence and decoded duplicates, and writes a new CSV. Supplied timing receipts are not independently authenticated; matching durations alone do not prove alignment.

## Offline evidence

Run from the checkout with Node, Python 3.11+ and FFmpeg on PATH for the optional loudness exercised by the Python test. The commands use temporary directories and do not open Live.

```sh
node test.js
python3 test_delivery.py
python3 -B -m unittest -v test_color_clip_groups
python3 test_null_compare.py
```

The gate/patch test covers overwrite refusal, mismatched fixture, symlinks, one-shot claim, and seven simulated LiveAPI scenarios, including an unconfigured patch. The checker test exercises real synthetic WAV reads and FFmpeg input measurement against synthetic receipts. The additional planner test checks clip grouping and exclusions; the comparator test checks signed samples and offsets. These are offline checks only. The commands were identified from the public source; this documentation change does not add new test results.

## Next real test

At a foreground break after approval, create and manually save the disposable set `Bridge Probe.als` in `~/Music/Ableton/Bridge Probe Project` with one audio track named `Bridge Host`. Leave transport stopped. Prepare that project's WAV with `node gate.js prepare`. Configure a disposable Max for Live device using the patch source and local JS files. In the staged patch the `js probe.js` object has no directory argument and deliberately rejects writes; set its single additional argument to the absolute, canonical disposable project directory, as one atom, before an authorized test. Verify the importer is pointed at that exact saved set before clicking enable once.

Confirm the new audio track and WAV at Arrangement 1.1.1, Warp off, no inserted devices, and read back actual tempo/fader without changing either. If the attempt is partial, preserve its receipt and inspect before retrying. The gate and patch are trusted local components, not a security boundary against other code running as the same OS user. The original workstation sources, alternate external transport, real sets, media, run receipts and private paths are not part of this checkout. No live Ableton proof, remote, publication or licensing grant is implied.

## Offline selection preview

Open `selection/preview.html` with a disposable project inventory to confirm track categories and queue proposed insert and trim actions. The page downloads a proposal for review. Validate it against the pinned project and inventory with `node selection/check-proposal.js PROJECT_FOLDER PLAN_FILE`.

The preview and checker operate offline. They do not apply edits or export audio. See [the selection preview guide](selection/preview-guide.txt) for inputs and sample commands.

## Stem sum and Main comparison

Compare distinct 48 kHz, 24-bit stereo WAVs that have already been rendered for the same range:

```sh
python3 null_compare.py --frames 48000 Main.wav Stem1.wav Stem2.wav
python3 test_null_compare.py
```

The comparator reads the files without altering them. It reports the unity-sum residual peak and RMS at zero shift, the best lag in samples within the search bounds, and each input's SHA-256. It uses exact integer accumulation with optional NumPy acceleration. A matching frame count alone does not establish the exported range or Main provenance.

## Local planner dataset

[Training fixture guide](training/GUIDE.txt): eight authored synthetic training examples and six held-out evaluation examples. This tests planning proposals only. No model has run, and no example authorizes writes or establishes a DAW capability.

```sh
python3 training/validate.py
python3 -B training/test_validate.py
```

## Offline Arrangement clip planner

Pass a synthetic Arrangement snapshot as JSON on standard input. The planner groups neighboring clips by color and estimates the resulting export duration. It uses the snapshot only and leaves Live and all audio files untouched.

```sh
python3 color_clip_groups.py <<'JSON'
{"tempo_bpm":120,"clips":[{"clip_id":1,"track_id":1,"track":"Demo Track","name":"Demo Clip","color":7,"start":0,"end":4,"muted":false}]}
JSON
```

## Contributing

Use a short synthetic clip to reproduce a selection or delivery issue. Compare the requested range with the planned range before testing in Live. Keep Live sets and recorded stems out of the report.

From the repository root, run the following check in a POSIX shell.

```sh
node test.js && python3 -B -m unittest test_color_clip_groups test_delivery test_null_compare
```
