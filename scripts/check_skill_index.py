#!/usr/bin/env python3
"""Check that README's skill index matches the installed skill directories."""

from pathlib import Path
import re
import sys


root = Path(sys.argv[1]) if len(sys.argv) == 2 else Path(__file__).resolve().parent.parent
readme = (root / "README.md").read_text(encoding="utf-8")
section = re.search(r"^## Skills\s*$(.*?)(?=^## |\Z)", readme, re.M | re.S)
if section is None:
    sys.exit("README.md: add a '## Skills' section listing every skill")

listed = re.findall(r"^- \[([^]]+)\]\(([^)]+)\)", section.group(1), re.M)
actual_paths = {path.parent.name: path.parent.relative_to(root) for path in (root / "skills").rglob("SKILL.md")}
actual = set(actual_paths)
names = [name for name, _ in listed]
missing = actual - set(names)
stale = set(names) - actual
wrong_links = [name for name, link in listed if name in actual_paths and link != f"{actual_paths[name]}/README.md"]
duplicates = {name for name in names if names.count(name) > 1}

if missing or stale or wrong_links or duplicates:
    for label, items in (
        ("add README links for", missing),
        ("remove stale README links for", stale),
        ("fix README link targets for", wrong_links),
        ("remove duplicate README links for", duplicates),
    ):
        if items:
            print(f"README.md: {label}: {', '.join(sorted(items))}", file=sys.stderr)
    sys.exit(1)
