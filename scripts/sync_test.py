#!/usr/bin/env python3
"""Check that skill sync preserves links owned by other installers."""

from pathlib import Path
import os
import subprocess
import tempfile


SCRIPT = Path(__file__).with_name("sync.sh")
SKILL = SCRIPT.parent.parent / "skills" / "pstack" / "pstack-samwise-gardening"


with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    foreign = root / "foreign"
    foreign.mkdir()
    env = os.environ.copy()
    homes = ("CLAUDE_HOME", "CODEX_HOME", "GROK_HOME", "GEMINI_CONFIG_DIR", "AGENTS_HOME")
    for name in homes:
        env[name] = str(root / name)

    foreign_link = root / "CODEX_HOME" / "skills" / SKILL.name
    foreign_link.parent.mkdir(parents=True)
    foreign_link.symlink_to(foreign)

    legacy_link = root / "AGENTS_HOME" / "skills" / SKILL.name
    legacy_link.parent.mkdir(parents=True)
    legacy_link.symlink_to(SCRIPT.parent.parent / SKILL.name)

    for _ in range(2):
        subprocess.run(["bash", str(SCRIPT)], env=env, check=True, capture_output=True, text=True)
        assert foreign_link.is_symlink() and foreign_link.resolve() == foreign
        managed_link = root / "CLAUDE_HOME" / "skills" / SKILL.name
        assert managed_link.is_symlink() and managed_link.resolve() == SKILL
        assert legacy_link.is_symlink() and legacy_link.resolve() == SKILL
