"""Compare the unity sum of 24-bit stereo stems with an independent Main WAV."""
import argparse
import hashlib
import json
import math
import wave
from contextlib import ExitStack
from pathlib import Path

try:
    import numpy as np
except ImportError:
    np = None

RATE = 48000
CHUNK = 32768
SCALE = 1 << 23
I64_MAX = (1 << 63) - 1


def pcm(reader, count):
    data = reader.readframes(count)
    if len(data) != count * 6:
        raise ValueError("Truncated PCM audio")
    if np is not None:
        octets = np.frombuffer(data, dtype=np.uint8).reshape(-1, 3).astype(np.int32)
        decoded = octets[:, 0] | (octets[:, 1] << 8) | (octets[:, 2] << 16)
        return (decoded ^ SCALE) - SCALE
    return [low + (mid << 8) + ((high - (256 if high >= 128 else 0)) << 16)
            for low, mid, high in zip(data[::3], data[1::3], data[2::3])]


def difference(left, right):
    if np is not None:
        return left - right
    return [a - b for a, b in zip(left, right)]


def peak_absolute(values):
    return max(int(max(values)), -int(min(values))) if np is None else max(int(values.max()), -int(values.min()))


def sum_squares(values, peak):
    if np is None or peak * peak > I64_MAX:
        return sum(int(value) ** 2 for value in values)
    squared = np.square(values, dtype=np.int64)
    if peak * peak * len(squared) <= I64_MAX:
        return int(squared.sum())
    # Reduce high and low parts separately so an unusually hot stem sum stays exact.
    low_bits = 24
    upper = int((squared >> low_bits).sum())
    lower = int((squared & ((1 << low_bits) - 1)).sum())
    return (upper << low_bits) + lower


def compare(paths, frames, lag_radius):
    """Report the unshifted residual and the least-error lag over common support."""
    paths = [path.resolve(strict=True) for path in paths]
    if len(paths) < 2 or len({(p.stat().st_dev, p.stat().st_ino) for p in paths}) != len(paths):
        raise ValueError("Provide a distinct Main reference and at least one distinct stem")
    if frames <= 2 * lag_radius or not 0 <= lag_radius <= 32:
        raise ValueError("Invalid frame count or lag search radius")
    lags = sorted(range(-lag_radius, lag_radius + 1), key=abs)
    lag_energy = dict.fromkeys(lags, 0)
    peak = energy = 0
    signal = [False] * len(paths)
    with ExitStack() as stack:
        readers = [stack.enter_context(wave.open(str(p), "rb")) for p in paths]
        for path, reader in zip(paths, readers):
            if (reader.getframerate(), reader.getnchannels(), reader.getsampwidth(),
                reader.getnframes()) != (RATE, 2, 3, frames):
                raise ValueError(f"Expected {frames} frames of 48 kHz stereo 24-bit PCM: {path}")
        for start in range(0, frames, CHUNK):
            end = min(start + CHUNK, frames)
            left, right = max(0, start - lag_radius), min(frames, end + lag_radius)
            reference = pcm(readers[0], end - start)
            width = (right - left) * 2
            mixed = [0] * width if np is None else np.zeros(width, dtype=np.int64)
            for index, reader in enumerate(readers[1:], 1):
                reader.setpos(left)
                samples = pcm(reader, right - left)
                signal[index] = signal[index] or (any(samples) if np is None else bool(samples.any()))
                if np is None:
                    mixed = [a + b for a, b in zip(mixed, samples)]
                else:
                    mixed += samples
            signal[0] = signal[0] or (any(reference) if np is None else bool(reference.any()))
            center = (start - left) * 2
            delta = difference(mixed[center:center + len(reference)], reference)
            chunk_peak = peak_absolute(delta)
            peak = max(peak, chunk_peak)
            energy += sum_squares(delta, chunk_peak)
            inner_start, inner_end = max(start, lag_radius), min(end, frames - lag_radius)
            if inner_end > inner_start:
                ref = reference[(inner_start - start) * 2:(inner_end - start) * 2]
                for lag in lags:
                    offset = (inner_start + lag - left) * 2
                    delta = difference(mixed[offset:offset + len(ref)], ref)
                    lag_energy[lag] += sum_squares(delta, peak_absolute(delta))
    if not all(signal):
        raise ValueError("Silent WAV: " + ", ".join(str(p) for p, audible in zip(paths, signal) if not audible))
    def dbfs(amplitude):
        return 20 * math.log10(amplitude / SCALE) if amplitude else "-inf"
    files = []
    for path in paths:
        with path.open("rb") as stream:
            digest = hashlib.sha256()
            for block in iter(lambda: stream.read(1024 * 1024), b""):
                digest.update(block)
            files.append({"path": str(path), "sha256": digest.hexdigest()})
    return dict(frames=frames, sample_rate_hz=RATE, channels=2, bit_depth=24,
                sample_math="numpy" if np is not None else "python",
                residual_peak_lsb=peak, residual_peak_dbfs=dbfs(peak),
                residual_rms_dbfs=dbfs(math.sqrt(energy / (2 * frames))),
                best_lag_frames=min(lags, key=lag_energy.__getitem__), lag_search_frames=lag_radius,
                lag_convention="Positive means the summed stems are later than Main.",
                independent_main=files[0], stems=files[1:])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--frames", type=int, required=True)
    parser.add_argument("--lag-radius", type=int, default=4)
    parser.add_argument("main", type=Path)
    parser.add_argument("stems", type=Path, nargs="+")
    args = parser.parse_args()
    try:
        print(json.dumps(compare([args.main, *args.stems], args.frames, args.lag_radius), indent=2))
    except (ValueError, OSError, EOFError, wave.Error) as error:
        parser.exit(1, str(error) + "\n")
