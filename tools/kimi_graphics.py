"""Call Kimi Coding API (k3) to generate graphics modules."""
import json
import os
import sys
import urllib.request

PROMPT = r'''You are a senior Three.js game graphics engineer. Output ONLY complete JavaScript files ready to paste — no markdown fences, no prose except brief // file comments at the top of each file.

Context: browser game Crystal Dash 3D, Three.js r160 via global THREE (no imports). Modules are IIFEs assigned to globals. Scene3D has getScene(), getCamera(), disposeWorldGroup(group). Loaded after scene3d.js.

Write TWO complete files:

===FILE: js/skyships.js===
Global: Skyships
API:
- init() — create a group of 6–10 stylized 70s/disco-futurism low-poly spaceships flying in the background (distant paths). Use only primitives (boxes, cones, cylinders, spheres, octahedrons). Neon purple/cyan/magenta/gold emissive materials. Engine glow PointLights. Each ship has a flight path (orbit or linear loop far from play area: y 8–30, z -20 to -120, x ±40).
- update(dt) — move ships smoothly, bank into turns, pulse engine glow, optional simple trail dots as tiny spheres that fade (keep max ~80 trail particles total).
- clear() — dispose geometries/materials and remove from scene.
- setTheme(level) — optional tint from level.ambient / fogColor if provided.

Ships should look cool from a third-person platformer camera, not collide with gameplay (pure decoration).

===FILE: js/atmos.js===
Global: Atmos
Ambient coolness layered on Scene3D after init:
- init() — add: (1) large soft aurora ribbons as translucent torus/plane strips high in sky with slow color shift cyan↔magenta↔gold, (2) distant crystal moon (octahedron cluster), (3) twinkling neon satellites (small groups orbiting), (4) volumetric-ish godray fake: a few tall thin translucent cones from above.
- update(dt, t) — animate aurora opacity/hue, moon spin, satellites.
- clear() — dispose.

Keep performance reasonable (no textures, no shaders beyond MeshStandard/MeshBasic). Use "use strict". Optional module.exports if typeof module !== "undefined".

Also append:

===FILE: patches/logic-tweak.txt===
Suggest numeric tweaks for easier platformer feel (MOVE_SPEED, JUMP_SPEED, GRAVITY, AIR_CONTROL, GEM_RADIUS, DASH) as key=value lines only.
'''


def main():
    key = os.environ.get("MOONSHOT_API_KEY") or os.environ.get("KIMI_API_KEY")
    if not key:
        print("missing MOONSHOT_API_KEY", file=sys.stderr)
        sys.exit(1)

    out_path = sys.argv[1] if len(sys.argv) > 1 else "kimi-graphics-out.txt"
    model = os.environ.get("KIMI_MODEL", "kimi-for-coding")
    body = {
        "model": model,
        "messages": [
            {
                "role": "system",
                "content": (
                    "You write production-ready Three.js game code. "
                    "Output only the requested files with ===FILE: path=== headers. "
                    "No markdown code fences. Keep each file under 250 lines."
                ),
            },
            {"role": "user", "content": PROMPT},
        ],
        "max_tokens": 8000,
    }
    # k3 supports reasoning_effort; coding models may ignore it
    if model in ("k3", "kimi-k3"):
        body["reasoning_effort"] = "low"

    req = urllib.request.Request(
        "https://api.kimi.com/coding/v1/chat/completions",
        data=json.dumps(body).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=240) as r:
        data = json.loads(r.read().decode("utf-8"))
    content = data["choices"][0]["message"].get("content") or ""
    with open(out_path, "w", encoding="utf-8") as f:
        f.write(content)
    print("model", data.get("model"))
    print("chars", len(content))
    print(content[:600])



if __name__ == "__main__":
    main()
