"""Verify signed samples, offset and optional integer acceleration."""

from collections import defaultdict
from pathlib import Path
from struct import pack
from tempfile import TemporaryDirectory

import null_compare as comparator


def write_wave(file, frames, events):
    audio_bytes = frames * 6
    with file.open('xb') as stream:
        stream.write(pack('<4sI4s4sIHHIIHH4sI', b'RIFF', audio_bytes + 36, b'WAVE', b'fmt ', 16,
                          1, 2, 48000, 288000, 6, 24, b'data', audio_bytes))
        stream.truncate(44 + audio_bytes)
        for frame, left, right in events:
            stream.seek(44 + 6 * frame)
            stream.write(left.to_bytes(3, 'little', signed=True) + right.to_bytes(3, 'little', signed=True))


def source(index, frames):
    return [(22 + index, 105013 * (index + 1), -50003 * (index + 1)),
            (32768, -601 * (index + 1), 359 * (index + 1)),
            (frames - 12 - index, 91, -77 * (index + 1))]


def make_fixture(folder, frames, count, shift):
    # Main is generated from the source model itself, independently of the exported stem files.
    mixed = defaultdict(lambda: [0, 0])
    for index in range(count):
        for frame, left, right in source(index, frames):
            mixed[frame][0] += left
            mixed[frame][1] += right
    main = folder / 'Independent Main.wav'
    write_wave(main, frames, [(frame, *values) for frame, values in mixed.items()])
    stems = []
    for index in range(count):
        file = folder / f'Stem {index + 1:02}.wav'
        write_wave(file, frames, [(frame + shift, left, right) for frame, left, right in source(index, frames)])
        stems.append(file)
    return [main, *stems]


def main():
    numpy = comparator.np
    with TemporaryDirectory(prefix="null-compare-test-") as temporary:
        frames = 65792
        files = make_fixture(Path(temporary), frames, 3, shift=1)
        try:
            comparator.np = None
            baseline = comparator.compare(files, frames, 4)
        finally:
            comparator.np = numpy
        assert baseline.pop("sample_math") == "python"
        assert baseline["best_lag_frames"] == 1
        assert baseline["residual_peak_lsb"] > 0
        if numpy is not None:
            accelerated = comparator.compare(files, frames, 4)
            assert accelerated.pop("sample_math") == "numpy"
            assert accelerated == baseline
            pattern = [1 << 28, -(1 << 28), 35, -111] * 16384
            actual = comparator.sum_squares(numpy.array(pattern, dtype=numpy.int64), 1 << 28)
            assert actual == sum(value ** 2 for value in pattern)
        try:
            comparator.compare([files[0], files[1], files[1]], frames, 4)
        except ValueError as error:
            assert "distinct" in str(error)
        else:
            raise AssertionError("Repeated stem accepted")
    backend = "Python and NumPy" if numpy is not None else "Python"
    print(f"PASS {backend}: stereo lag, residual, and repeated input refusal.")


if __name__ == "__main__":
    main()
