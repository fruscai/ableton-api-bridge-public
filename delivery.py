import argparse
import array
import csv
import hashlib
import json
import math
import re
import subprocess
import sys
import wave
from pathlib import Path


def sha256(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def peak_value(data, width):
    if width == 1:
        return max(abs(min(data) - 128), abs(max(data) - 128))
    if width == 3:
        padded = bytearray(len(data) // 3 * 4)
        for index in range(3):
            padded[index + 1::4] = data[index::3]
        data = padded
    samples = array.array('h' if width == 2 else 'i')
    samples.frombytes(data)
    if sys.byteorder != 'little':
        samples.byteswap()
    peak = max(abs(min(samples)), abs(max(samples)))
    return peak >> 8 if width == 3 else peak


def integrated_loudness(path):
    proc = subprocess.run(['ffmpeg', '-nostdin', '-hide_banner', '-nostats', '-i', str(path),
                           '-af', 'loudnorm=print_format=json', '-f', 'null', '-'],
                          capture_output=True, text=True, check=True)
    values = re.findall(r'"input_i"\s*:\s*"([^"]+)"', proc.stderr)
    if len(values) != 1:
        raise ValueError('Missing integrated loudness result')
    return values[0] if math.isfinite(float(values[0])) else 'below measurement gate'


def inspect(path, loudness):
    digest = hashlib.sha256()
    with wave.open(str(path)) as wav:
        frames, channels, rate, width = wav.getnframes(), wav.getnchannels(), wav.getframerate(), wav.getsampwidth()
        if width not in (1, 2, 3, 4) or not frames or wav.getcomptype() != 'NONE':
            raise ValueError('Expected nonempty integer PCM WAV')
        consumed = peak = 0
        while data := wav.readframes(65536):
            consumed += len(data)
            peak = max(peak, peak_value(data, width))
            digest.update(data)
        if consumed != frames * channels * width:
            raise ValueError('Incomplete WAV data')
    db = 20 * math.log10(peak / 2**(8 * width - 1)) if peak else -math.inf
    return dict(frames=frames, channels=channels, hz=rate, bits=8*width, seconds=frames/rate,
                sample_peak_dbfs=db, digitally_silent=peak == 0, pcm_sha256=digest.hexdigest(),
                integrated_lufs=integrated_loudness(path) if loudness else '')


def audit(folder, manifest, output, loudness=False):
    config = json.loads(manifest.read_text())
    source = Path(config['source_set']).resolve(strict=True)
    source_hash = sha256(source)
    if source_hash != config['source_sha256']:
        raise ValueError('Source version hash mismatch')
    declared = config['stems']
    names = [s['file'] for s in declared]
    ids = [s['stem_id'] for s in declared]
    if not names or len(set(names)) != len(names) or len(set(ids)) != len(ids) or not all(ids):
        raise ValueError('Missing or repeated stem ID or filename')
    files = {p.name for p in folder.iterdir() if p.suffix.lower() == '.wav'}
    if set(names) != files:
        raise ValueError('WAV inventory differs from manifest')
    rows, seen = [], {}
    for stem in declared:
        p = folder / stem['file']
        if p.is_symlink() or p.resolve().parent != folder.resolve():
            raise ValueError('Expected local WAV in the delivery directory')
        metrics = inspect(p, loudness)
        file_hash = sha256(p)
        duplicate_key = tuple(metrics[k] for k in ('hz','channels','bits','frames','pcm_sha256'))
        duplicate = seen.setdefault(duplicate_key, stem['stem_id'])
        evidence = stem.get('timing_receipt')
        timing = {}
        if evidence:
            if evidence.get('source_sha256') != source_hash or evidence.get('wav_sha256') != file_hash:
                raise ValueError('Timing receipt hash mismatch')
            for field in ('clip_start_beats','render_start_beats'):
                if type(evidence.get(field)) not in (int,float) or not math.isfinite(evidence[field]):
                    raise ValueError('Invalid timing receipt')
                timing[field] = evidence[field]
            if not all(isinstance(evidence.get(k),str) and evidence[k].strip() for k in ('clip_id','track_id','clip_readback_ref','render_settings_ref')):
                raise ValueError('Incomplete timing receipt')
            timing.update({k:evidence[k] for k in ('clip_id','track_id','clip_readback_ref','render_settings_ref')})
        row = dict(stem_id=stem['stem_id'], file=p.name, source_version=source.name,
                   source_sha256=source_hash, wav_sha256=file_hash, **metrics,
                   duplicate_of='' if duplicate == stem['stem_id'] else duplicate,
                   timing_basis='supplied receipt' if evidence else 'unknown', **timing)
        rows.append(row)
    duration_match = len({(r['hz'],r['frames']) for r in rows}) == 1
    have_starts = all('render_start_beats' in r for r in rows)
    common = ('yes' if len({r['render_start_beats'] for r in rows}) == 1 else 'no') if have_starts else 'unknown'
    for r in rows:
        r.update(common_render_start=common, matching_frame_lengths=duration_match,
                 format_pass=(r['hz'],r['bits'],r['channels'])==(48000,24,2),
                 peak_pass=r['sample_peak_dbfs'] <= config['peak_ceiling_dbfs'])
    headers = list(dict.fromkeys([k for r in rows for k in r] + ['clip_id','track_id','clip_start_beats',
        'render_start_beats','clip_readback_ref','render_settings_ref','cue_use','owner','publisher','PRO','splits','credits']))
    with output.open('x', newline='') as out:
        writer = csv.DictWriter(out, fieldnames=headers)
        writer.writeheader()
        writer.writerows(rows)
    return duration_match and common == 'yes' and all(r['format_pass'] and r['peak_pass'] for r in rows)


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    for name in ('wav_folder','manifest','output_csv'):
        cli.add_argument(name, type=Path)
    cli.add_argument('--loudness', action='store_true')
    args = cli.parse_args()
    sys.exit(0 if audit(args.wav_folder,args.manifest,args.output_csv,args.loudness) else 2)
