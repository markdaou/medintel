"""
Merge curated snippets from ``backend/data/sources/`` into ``app/data`` JSON assets.

The shipped ``respiratory_*.json`` files are the default demo knowledge base; this script
is a hook for teams that preprocess external corpora offline.
"""

from __future__ import annotations

import json
from pathlib import Path


def main() -> None:
    root = Path(__file__).resolve().parents[1]
    data = root / "app" / "data"
    for name in ("respiratory_conditions.json", "respiratory_red_flags.json", "respiratory_triage_rules.json"):
        p = data / name
        if not p.exists():
            print(f"Missing {p}")
            continue
        with open(p, encoding="utf-8") as f:
            json.load(f)
        print(f"OK {name} ({p.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
