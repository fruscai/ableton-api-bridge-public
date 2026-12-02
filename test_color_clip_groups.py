"""Verify clip membership and exclusion across Arrangement tracks."""
import unittest

from color_clip_groups import plan_clip_exports


def clip(ident, track, color, start, end, muted=False):
    return {'clip_id': ident, 'track_id': track, 'track': str(track),
            'name': 'Clip ' + str(ident), 'color': color, 'start': start,
            'end': end, 'muted': muted}


class ClipColorGroups(unittest.TestCase):
    def test_separated_runs_and_cross_color_leakage(self):
        rows = [clip(1, 21, 7, 0, 4), clip(2, 22, 7, 3, 8),
                clip(3, 21, 9, 5, 9), clip(4, 22, 9, 8, 10),
                clip(5, 22, 7, 20, 23), clip(6, 21, 7, 21, 25),
                clip(7, 21, 9, 26, 27, muted=True)]
        result = plan_clip_exports({'tempo_bpm': 120, 'clips': rows})
        assets = result['assets']
        self.assertEqual([(g['color'], g['start'], g['end']) for g in assets],
                         [(7, 0, 8), (9, 5, 10), (7, 20, 25)])
        self.assertEqual([[i['clip_id'] for i in g['exclude']] for g in assets], [[3], [2], []])
        self.assertEqual([g['estimated_frames_48000'] for g in assets], [192000, 120000, 120000])
        self.assertEqual(result['muted_source_clips'], 1)

    def test_duplicate_identity_refused(self):
        rows = [clip(1, 21, 5, 0, 4), clip(1, 22, 5, 1, 5)]
        with self.assertRaisesRegex(ValueError, 'distinct Live clip identities'):
            plan_clip_exports({'tempo_bpm': 120, 'clips': rows})


if __name__ == '__main__':
    unittest.main()
