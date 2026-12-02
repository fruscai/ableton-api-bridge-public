"""Group connected Arrangement clips by clip color and time."""

from collections import defaultdict
import json
from math import isfinite
import sys


def connected_groups(clips):
    by_color = defaultdict(list)
    for clip in clips:
        if (not isfinite(clip['start']) or not isfinite(clip['end']) or
                clip['start'] < 0 or clip['end'] <= clip['start']):
            raise ValueError('Invalid clip interval')
        by_color[clip['color']].append(clip)
    groups = []
    for color, members in by_color.items():
        current = None
        for clip in sorted(members, key=lambda row: (row['start'], row['end'], row['track'])):
            if current is None or clip['start'] > current['end']:
                current = {'color': color, 'start': clip['start'], 'end': clip['end'], 'clips': []}
                groups.append(current)
            current['end'] = max(current['end'], clip['end'])
            current['clips'].append(clip)
    return sorted(groups, key=lambda row: (row['start'], row['end'], row['color']))


def group_clips(clips):
    return [{**row, 'clips': [clip['name'] for clip in row['clips']]} for row in connected_groups(clips)]


def plan_clip_exports(snapshot):
    clips = snapshot['clips']
    ids = [row['clip_id'] for row in clips]
    if not ids or any(type(value) is not int or value < 1 for value in ids) or len(ids) != len(set(ids)):
        raise ValueError('Expected distinct Live clip identities')
    active = [clip for clip in clips if not clip['muted']]
    tempo = snapshot['tempo_bpm']
    if not active or not isfinite(tempo) or tempo <= 0:
        raise ValueError('No active Arrangement clips or readable tempo')
    assets = []
    for group in connected_groups(active):
        included = {row['clip_id'] for row in group['clips']}
        tracks = {row['track_id'] for row in group['clips']}
        excluded = [row for row in active if row['track_id'] in tracks and row['clip_id'] not in included
                    and row['start'] < group['end'] and row['end'] > group['start']]
        duration = group['end'] - group['start']
        seconds = duration * 60 / tempo
        assets.append({**group, 'exclude': excluded, 'duration_beats': duration,
                       'estimated_seconds': seconds, 'estimated_frames_48000': round(seconds * 48000)})
    return {'assets': assets, 'muted_source_clips': len(clips) - len(active)}


if __name__ == '__main__':
    json.dump(plan_clip_exports(json.load(sys.stdin)), sys.stdout)
