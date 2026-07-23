"""Frontend smoke tests — fail the build on common regressions:

* the page doesn't serve,
* a <script>/<link> points at a file that isn't there,
* a JS file has a syntax error,
* pure game logic unit checks (no Three.js).
"""
import re
import shutil
import subprocess
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

import app as appmod

ROOT = Path(__file__).resolve().parent.parent
client = TestClient(appmod.app)


def _asset_refs():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    refs = re.findall(r'(?:src|href)="([^"]+)"', html)
    # local assets only (skip CDN / fonts)
    return sorted(
        {
            r
            for r in refs
            if r.endswith((".js", ".css")) and not r.startswith("http")
        }
    )


def test_index_is_served():
    r = client.get("/")
    assert r.status_code == 200
    assert "Crystal Dash" in r.text


@pytest.mark.parametrize("ref", _asset_refs())
def test_referenced_asset_exists(ref):
    r = client.get("/" + ref.lstrip("/"))
    assert r.status_code == 200, f"{ref} -> HTTP {r.status_code}"


_JS_FILES = sorted((ROOT / "js").glob("*.js"))


@pytest.mark.skipif(shutil.which("node") is None, reason="node not installed")
@pytest.mark.parametrize("js", _JS_FILES, ids=lambda p: p.name)
def test_js_syntax(js):
    res = subprocess.run(
        ["node", "--check", str(js)], capture_output=True, text=True
    )
    assert res.returncode == 0, res.stderr


@pytest.mark.skipif(shutil.which("node") is None, reason="node not installed")
def test_logic_scoring():
    """Run pure logic assertions in Node (levels + scoring)."""
    script = r"""
const Logic = require('../js/logic.js');
const Levels = require('../js/levels.js');
const level = Levels.get(0);
const run = Logic.createRunState(0, level);
if (run.gemsTotal !== level.gems.length) process.exit(2);
const pts = Logic.scoreGem(run);
if (pts < 100) process.exit(3);
if (run.gemsCollected !== 1) process.exit(4);
Logic.scoreLevelClear(run, 10);
if (!run.finished || run.score < 500) process.exit(5);
if (Levels.count() < 3) process.exit(6);
// ground check
const gy = Logic.groundY([{x:0,y:0,z:0,w:4,h:1,d:4}], 0, 0, 0.5, -1);
if (gy === null) process.exit(7);
console.log('ok');
"""
    res = subprocess.run(
        ["node", "-e", script],
        cwd=str(Path(__file__).parent),
        capture_output=True,
        text=True,
    )
    assert res.returncode == 0, res.stdout + res.stderr
    assert "ok" in res.stdout
