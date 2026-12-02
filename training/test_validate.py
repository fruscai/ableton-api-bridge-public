import copy
import json
import unittest
from pathlib import Path
from validate import validate


class InvalidPlans(unittest.TestCase):
    def setUp(self):
        self.row = json.loads(Path(__file__).with_name("train.v1.jsonl").read_text().splitlines()[0])

    def test_reject_mutations(self):
        for field, value in (("execute", True), ("operation", "click"), ("status", "completed"), ("cuts", [])):
            with self.subTest(field=field), self.assertRaises(ValueError):
                row = copy.deepcopy(self.row)
                row["target"][field] = value
                validate(row)

    def test_invalid_range(self):
        self.row["context"]["selected_cuts"][0]["end_frame"] = 1
        self.row["target"]["cuts"] = self.row["context"]["selected_cuts"]
        with self.assertRaises(ValueError):
            validate(self.row)


if __name__ == "__main__":
    unittest.main()
