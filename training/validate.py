import json
import re
from pathlib import Path


def require(condition, message):
    if not condition:
        raise ValueError(message)


def keys(value, names):
    require(isinstance(value, dict) and set(value) == set(names.split()), "unexpected fields")


def validate(row):
    keys(row, "version id family request context target")
    require(type(row["version"]) is int and row["version"] == 1, "unknown schema")
    require(re.fullmatch(r"(train|eval)-[0-9]+", row["id"]), "invalid example ID")
    require(re.fullmatch(r"[a-z_]+", row["family"]), "invalid family")
    require(isinstance(row["request"], str) and row["request"].strip(), "empty request")
    context, target = row["context"], row["target"]
    keys(context, "approved destination api_only verified_write_ops selected_cuts")
    keys(target, "status operation cuts reasons execute")
    require(context["api_only"] is True and target["execute"] is False, "proposal only")
    require(type(context["approved"]) is bool and context["destination"] in ("exists", "fresh"), "invalid destination or approval")
    require(context["verified_write_ops"] == [], "unverified capability")
    op = target["operation"]
    require(op in ("render", "preview", "save", "collect_save"), "unknown operation")
    cuts = context["selected_cuts"]
    require(isinstance(cuts, list) and cuts == target["cuts"], "changed cut list")
    require(bool(cuts) == (op in ("preview", "render")), "wrong cut scope")
    reasons = []
    for cut in cuts:
        keys(cut, "start_frame end_frame tail_policy")
        for field in ("start_frame", "end_frame"):
            n = cut[field]
            require(n is None or (type(n) is int and n >= 0), "invalid frame")
        a, b = cut["start_frame"], cut["end_frame"]
        require(a is None or b is None or a < b, "empty or reversed cut")
        require(cut["tail_policy"] in (None, "hard_stop"), "unknown tail policy")
        for field in ("start_frame", "end_frame", "tail_policy"):
            if cut[field] is None and field not in reasons:
                reasons.append(field)
    if op != "preview":
        if context["destination"] == "exists":
            reasons.append("destination_exists")
        if not context["approved"]:
            reasons.append("approval_required")
        if any(word in row["request"].lower().split() for word in ("menu", "dialog")):
            reasons.append("cursor_forbidden")
        reasons.append("unverified_api")
    status = "blocked" if op != "preview" else ("clarify" if reasons else "preview")
    require(target["status"] == status and target["reasons"] == reasons, "mismatched outcome")


def check_dataset(root):
    seen_ids, seen_requests, families = set(), set(), {}
    for split in ("train", "eval"):
        rows = (root / (split + ".v1.jsonl")).read_text(encoding="utf-8").splitlines()
        require(rows, "empty split")
        families[split] = set()
        for line_number, line in enumerate(rows, 1):
            try:
                row = json.loads(line)
                validate(row)
                require(row["id"].startswith(split + "-") and row["id"] not in seen_ids, "duplicate or misplaced ID")
                request = row["request"].casefold().strip()
                require(request not in seen_requests, "duplicate request")
                seen_ids.add(row["id"])
                seen_requests.add(request)
                families[split].add(row["family"])
            except (ValueError, KeyError, TypeError) as error:
                raise ValueError(f"{split} line {line_number}: {error}") from error
        print(f"{split}: {len(rows)} examples, {len(families[split])} families")
    require(families["train"].isdisjoint(families["eval"]), "family leakage")


if __name__ == "__main__":
    check_dataset(Path(__file__).resolve().parent)
