# Ableton API Bridge

[Contributing](CONTRIBUTING.md) · [Security and privacy](SECURITY.md) · [Source history](https://github.com/fruscai/ableton-api-bridge-public/commits/main/)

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

The gate/patch test covers overwrite refusal, mismatched fixture, symlinks, one-shot claim, and seven simulated LiveAPI scenarios, including an unconfigured patch. The checker test exercises real synthetic WAV reads and FFmpeg input measurement against synthetic receipts. The additional planner test checks clip grouping and exclusions; the comparator test checks signed samples and offsets. These are offline checks only. The optional dataset checks are separate from this suite.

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

## Optional planner validation

The [validator](training/validate.py) and [its tests](training/test_validate.py) require two files that are absent from this checkout, `training/train.v1.jsonl` and `training/eval.v1.jsonl`. The [format guide](training/GUIDE.txt) describes the intended data. Its two validation commands cannot run on the public files alone. The clip planner below needs neither dataset.

To check a single proposal without the withheld files, run this from the repository root. The first call prints `Preview accepted`. Changing only the execution flag then produces `proposal only`. The validator does not open Live or play audio.

```sh
python3 -B - <<'PYTHON'
from training.validate import validate

cuts = [dict(start_frame=48000, end_frame=96000, tail_policy="hard_stop")]
row = dict(
    version=1, id="train-1", family="range_preview",
    request="Preview frames 48000 through 95999",
    context=dict(approved=False, destination="fresh", api_only=True,
                 verified_write_ops=[], selected_cuts=cuts),
    target=dict(status="preview", operation="preview", cuts=cuts,
                reasons=[], execute=False),
)
validate(row)
print("Preview accepted")
row["target"]["execute"] = True
try:
    validate(row)
except ValueError as error:
    print(error)
else:
    raise AssertionError("Expected an execution request to fail")
PYTHON
```

## Offline Arrangement clip planner

Pass a synthetic Arrangement snapshot as JSON on standard input. The planner groups neighboring clips by color and estimates the resulting export duration. It uses the snapshot only and leaves Live and all audio files untouched.

```sh
python3 color_clip_groups.py <<'JSON'
{"tempo_bpm":120,"clips":[{"clip_id":1,"track_id":1,"track":"Demo Track","name":"Demo Clip","color":7,"start":0,"end":4,"muted":false}]}
JSON
```

The example returns one four-beat asset. At 120 beats per minute that is 2 seconds, or 96,000 frames at 48 kHz. These are estimates, not a render.

## Offline checks before a Live session

Start with [gate.js](gate.js) and [test.js](test.js). The gate prepares the input. [probe.js](probe.js) handles the Live API call. [delivery.py](delivery.py) checks already rendered files against a manifest, while [null_compare.py](null_compare.py) compares sample data.

Run `node test.js` from the root. Look for the preparation and overwrite checks to pass. For the separate audio check, run `python3 test_delivery.py` with FFmpeg on PATH. These checks use temporary data. Neither exports stems from a running set.

**Troubleshooting.** If the offline gate passes but the device refuses to write, check the saved set name, stopped transport and the project directory argument on the patch. Keep the refusal in place when the directory is missing.

## Source status

**December 26, 2026.** The offline gate, grouping, delivery and null comparison checks passed. A Live session and a native stem export still require separate checks.

No GitHub release was published as of this check. See [release notes](RELEASE_NOTES.md) for the project history.
