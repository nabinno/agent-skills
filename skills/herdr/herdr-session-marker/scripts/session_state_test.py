#!/usr/bin/env python3
"""Exercise past empty-session failures through the real marker CLI."""

from pathlib import Path
import json
import os
import subprocess
import sys
import tempfile


MARKER = Path(sys.argv[1]) if len(sys.argv) == 2 else Path(__file__).with_name("herdr-session-marker")
FAKE_HERDR = r'''#!/usr/bin/env python3
import json
import os
from pathlib import Path
import sys

args = sys.argv[1:]
if args[:2] == ["agent", "list"]:
    print(json.dumps({"result": {"agents": [{"pane_id": "p1", "agent": os.environ["TEST_AGENT"], "agent_status": os.environ["TEST_STATUS"]}]}}))
elif args[:2] == ["agent", "read"]:
    print(os.environ["TEST_SCREEN"])
elif args[:2] == ["pane", "get"]:
    print(json.dumps({"result": {"pane": {"tab_id": "t1", "label": ""}}}))
elif args[:2] == ["tab", "get"]:
    print(json.dumps({"result": {"tab": {"label": "Tab"}}}))
elif args[:2] == ["pane", "rename"]:
    Path(os.environ["TEST_RENAMES"]).write_text(args[-1], encoding="utf-8")
else:
    sys.exit(f"unexpected herdr command: {args}")
'''


def sync_output(marker, root, agent, status, command):
    (root / "herdr").write_text(FAKE_HERDR, encoding="utf-8")
    (root / "herdr").chmod(0o755)
    (root / "renamed").unlink(missing_ok=True)
    env = os.environ.copy()
    env.update(
        HOME=str(root),
        XDG_RUNTIME_DIR=str(root),
        HERDR_BIN_PATH=str(root / "herdr"),
        HERDR_PANE_ID="p1",
        TEST_AGENT=agent,
        TEST_STATUS=status,
        TEST_SCREEN="",
        TEST_RENAMES=str(root / "renamed"),
    )
    result = subprocess.run(["bash", str(marker), *command], text=True, capture_output=True, env=env)
    assert result.returncode == 0, result.stderr
    assert not (root / "renamed").exists(), "dry-run or skip must not rename"
    return result.stdout


def run(marker, root, agent, status, screen, command, expected, input_text=""):
    env = os.environ.copy()
    env.update(
        HOME=str(root),
        XDG_RUNTIME_DIR=str(root),
        HERDR_BIN_PATH=str(root / "herdr"),
        HERDR_PANE_ID="p1",
        TEST_AGENT=agent,
        TEST_STATUS=status,
        TEST_SCREEN=screen,
        TEST_RENAMES=str(root / "renamed"),
    )
    (root / "herdr").write_text(FAKE_HERDR, encoding="utf-8")
    (root / "herdr").chmod(0o755)
    (root / "renamed").unlink(missing_ok=True)
    result = subprocess.run(["bash", str(marker), *command], input=input_text, text=True, capture_output=True, env=env)
    assert result.returncode == 0, result.stderr
    observed = (root / "renamed").read_text(encoding="utf-8") if (root / "renamed").exists() else result.stdout
    assert f"Tab {expected}" in observed, (command, observed, result.stderr)


with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    run(MARKER, root, "agy", "idle", "", ["statusline", "agy"], "○",
        json.dumps({"agent_state": "idle", "context_window": {"total_input_tokens": 0, "total_output_tokens": 0}}))
    run(MARKER, root, "agy", "idle", "", ["statusline", "agy"], "●",
        json.dumps({"agent_state": "idle", "context_window": {"total_input_tokens": 1, "total_output_tokens": 0}}))

    empty_agy = "Antigravity CLI\n▄▀▀  ▀▀▄\n┃ notice\n" + "─" * 25 + "\n> Type a message\n" + "─" * 25
    run(MARKER, root, "agy", "idle", empty_agy, ["sync", "--dry-run"], "○")
    used_agy = empty_agy.replace("┃ notice\n", "┃ notice\nresponse\n")
    run(MARKER, root, "agy", "idle", used_agy, ["sync", "--dry-run"], "●")

    empty_codex = ">_ OpenAI Codex (\n› Ask Codex to do anything"
    run(MARKER, root, "codex", "done", empty_codex, ["sync", "--dry-run"], "○")
    run(MARKER, root, "codex", "done", empty_codex + "\n› hello", ["sync", "--dry-run"], "●")

    run(MARKER, root, "cursor", "idle", "", ["hook", "cursor", "sessionStart"], "○", "{}")
    run(MARKER, root, "cursor", "idle", "", ["hook", "cursor", "beforeSubmitPrompt"], "●", "{}")
    run(MARKER, root, "cursor", "working", "", ["sync", "--dry-run", "--agent", "cursor"], "●")
    run(MARKER, root, "cursor", "idle", "", ["sync", "--dry-run", "--agent", "cursor", "--others", "fresh"], "○")
    skipped = sync_output(MARKER, root, "cursor", "idle", ["sync", "--dry-run", "--agent", "cursor"])
    assert "skip p1 (cursor, idle)" in skipped, skipped

    settings = [root / ".gemini" / "antigravity-cli" / "settings.json",
                root / ".gemini-work" / "antigravity-cli" / "settings.json"]
    for path in settings:
        path.parent.mkdir(parents=True)
        path.write_text(json.dumps({"statusLine": {"type": "command", "command": "echo original", "enabled": True}}), encoding="utf-8")
    env = os.environ.copy()
    env.update(HOME=str(root), CODEX_HOME=str(root / "codex"), GROK_HOME=str(root / "grok"),
               CLAUDE_CONFIG_DIR=str(root / "claude"), GEMINI_CONFIG_DIR=str(root / "gemini-config"),
               ANTIGRAVITY_CLI_CONFIG_DIR=str(root / "agy-config"), ANTIGRAVITY_CLI_DATA_DIR=str(settings[0].parent))
    cursor_hooks = root / ".cursor" / "hooks.json"
    cursor_hooks.parent.mkdir()
    cursor_hooks.write_text(json.dumps({"version": 1, "hooks": {"sessionStart": [{"type": "command", "command": "echo user-hook"}]}}), encoding="utf-8")

    subprocess.run(["bash", str(MARKER), "install"], env=env, check=True, capture_output=True, text=True)
    for path in settings:
        command = json.loads(path.read_text(encoding="utf-8"))["statusLine"]["command"]
        assert "herdr-session-marker statusline agy --wrap-b64" in command, (path, command)
    installed = json.loads(cursor_hooks.read_text(encoding="utf-8"))
    assert installed["version"] == 1, installed
    assert [h["command"] for h in installed["hooks"]["sessionStart"]][0] == "echo user-hook", installed
    assert installed["hooks"]["sessionStart"][-1]["command"].endswith("herdr-session-marker hook cursor sessionStart"), installed
    assert installed["hooks"]["beforeSubmitPrompt"][0]["command"].endswith("herdr-session-marker hook cursor beforeSubmitPrompt"), installed

    subprocess.run(["bash", str(MARKER), "uninstall"], env=env, check=True, capture_output=True, text=True)
    for path in settings:
        command = json.loads(path.read_text(encoding="utf-8"))["statusLine"]["command"]
        assert command == "echo original", (path, command)
    assert json.loads(cursor_hooks.read_text(encoding="utf-8")) == {
        "version": 1, "hooks": {"sessionStart": [{"type": "command", "command": "echo user-hook"}]}}
