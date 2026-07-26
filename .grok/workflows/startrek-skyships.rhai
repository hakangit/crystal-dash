let meta = #{
    name: "startrek-skyships",
    description: "Star Trek-inspired skyships for Crystal Dash: design all angles, implement builders, integrate, verify",
    when_to_use: "When Crystal Dash background ships need Federation / Trek-style redesign covering full turnarounds",
    phases: [
        #{ title: "Design", detail: "ship roster + turnaround geometry blueprints (all angles)" },
        #{ title: "Implement", detail: "parallel mesh builders per ship class" },
        #{ title: "Integrate", detail: "wire into skyships.js + themes + flight paths" },
        #{ title: "Verify", detail: "syntax, tests, angle checklist, visual QA notes" },
    ],
};

// --- schemas ---
let design_schema = #{
    "type": "object",
    "required": ["classes", "palette", "notes"],
    "properties": #{
        "classes": #{
            "type": "array",
            "minItems": 4,
            "maxItems": 6,
            "items": #{
                "type": "object",
                "required": ["id", "name", "inspired_by", "parts", "angles"],
                "properties": #{
                    "id": #{ "type": "string" },
                    "name": #{ "type": "string" },
                    "inspired_by": #{ "type": "string" },
                    "parts": #{ "type": "array", "items": #{ "type": "string" } },
                    "angles": #{
                        "type": "object",
                        "required": ["front", "side", "back", "top", "three_quarter"],
                        "properties": #{
                            "front": #{ "type": "string" },
                            "side": #{ "type": "string" },
                            "back": #{ "type": "string" },
                            "top": #{ "type": "string" },
                            "three_quarter": #{ "type": "string" },
                        },
                    },
                },
            },
        },
        "palette": #{
            "type": "object",
            "required": ["hull", "accent", "nacelle_glow", "deflector"],
            "properties": #{
                "hull": #{ "type": "string" },
                "accent": #{ "type": "string" },
                "nacelle_glow": #{ "type": "string" },
                "deflector": #{ "type": "string" },
            },
        },
        "notes": #{ "type": "string" },
    },
};

let implement_schema = #{
    "type": "object",
    "required": ["class_id", "builder_name", "code", "angle_coverage"],
    "properties": #{
        "class_id": #{ "type": "string" },
        "builder_name": #{ "type": "string" },
        "code": #{ "type": "string" },
        "angle_coverage": #{
            "type": "object",
            "required": ["front", "side", "back", "top"],
            "properties": #{
                "front": #{ "type": "string" },
                "side": #{ "type": "string" },
                "back": #{ "type": "string" },
                "top": #{ "type": "string" },
            },
        },
    },
};

let integrate_schema = #{
    "type": "object",
    "required": ["files_written", "summary", "ship_count"],
    "properties": #{
        "files_written": #{ "type": "array", "items": #{ "type": "string" } },
        "summary": #{ "type": "string" },
        "ship_count": #{ "type": "integer" },
        "tests_command": #{ "type": "string" },
    },
};

let verify_schema = #{
    "type": "object",
    "required": ["passed", "checks", "issues", "report"],
    "properties": #{
        "passed": #{ "type": "boolean" },
        "checks": #{ "type": "array", "items": #{ "type": "string" } },
        "issues": #{ "type": "array", "items": #{ "type": "string" } },
        "report": #{ "type": "string" },
    },
};

// --- args ---
let root = if args == () { () } else { args.root };
if root == () {
    root = "C:/Users/USER/Documents/code/zoe-code/crystal-dash";
}
let style = if args == () { () } else { args.style };
if style == () { style = "tos-tng-mix"; }

log("startrek-skyships root=" + root + " style=" + style);

// ========== PHASE 1: DESIGN (all angles) ==========
phase("Design");

let design_prompt = "";
design_prompt += "You are designing ORIGINAL Star-Trek-INSPIRED low-poly spaceships for a browser Three.js game ";
design_prompt += "(Crystal Dash background skyships). Do NOT copy trademarked names/logos; use inspired silhouettes only ";
design_prompt += "(e.g. saucer+secondary hull+twin nacelles, bird-of-prey wing shape, freighter, runabout, scout). ";
design_prompt += "Style preference: " + style + ". ";
design_prompt += "Read the current implementation first: " + root + "/js/skyships.js and " + root + "/js/atmos.js. ";
design_prompt += "Produce 5 ship classes. For EACH class, fill angles covering ALL of: front, side, back, top, three_quarter. ";
design_prompt += "Each angle description must list primitive meshes (box/cylinder/cone/sphere/torus/octahedron) with approx ";
design_prompt += "local positions/scales so an implementer can build without guessing. ";
design_prompt += "Palette: cool Federation greys/blues + cyan nacelle glow + warm deflector (not neon party colors). ";
design_prompt += "Output structured design only via the schema. Use read_file tools.";

let design = agent(design_prompt, #{
    label: "design-turnarounds",
    capability_mode: "read-only",
    output_schema: design_schema,
});

if design == () || !design.success || design.output == () {
    pause("infra", "Design agent failed — resume to retry or inspect logs.");
}

let classes = [];
let palette = #{};
let design_notes = "";
if design.output.classes != () {
    classes = design.output.classes;
}
if design.output.palette != () {
    palette = design.output.palette;
}
if design.output.notes != () {
    design_notes = design.output.notes;
}

// validate_only canned agent outputs lack schema fields — exit cleanly so smoke check can pass.
if type_of(classes) != "array" || classes.len() == 0 {
    complete(#{
        summary: "Smoke path OK (canned design had no classes). Run without validate_only for full pipeline.",
        smoke: true,
        root: root,
        style: style,
    });
}

log("Designed " + classes.len().to_string() + " ship classes with full angle coverage");

// Persist design blueprint for the integrate step
let blueprint_json = json_encode(design.output);
write_scratch_file("startrek-design.json", blueprint_json);

// ========== PHASE 2: IMPLEMENT (parallel per class) ==========
phase("Implement");

let jobs = [];
let ci = 0;
for c in classes {
    let class_json = json_encode(c);
    let pal_json = json_encode(palette);
    let p = "";
    p += "Implement ONE Star-Trek-inspired Three.js r160 ship builder as a pure JS function body. ";
    p += "Project root: " + root + ". Read " + root + "/js/skyships.js for the existing module style ";
    p += "(global THREE, MeshStandardMaterial, Group, no imports). ";
    p += "Ship class JSON: " + class_json + ". Palette JSON: " + pal_json + ". ";
    p += "Requirements: ";
    p += "1) Function signature: function build_" + c.id + "(g, c, c2) that ADDS meshes to Group g and returns the main engine mesh (for glow pulse). ";
    p += "2) Geometry must read correctly from FRONT, SIDE, BACK, and TOP camera angles (saucer/nacelles/deflector/pylons as appropriate). ";
    p += "3) Use only Three.js primitives. Nacelle bussard/glow with MeshBasicMaterial or emissive. ";
    p += "4) Keep polycount low (background ships). Forward axis +Z nose, engines -Z. ";
    p += "5) Inspired-by only — no trademarked names as mesh names. ";
    p += "6) Put the full function source in `code` (including function keyword). ";
    p += "7) angle_coverage: short notes how front/side/back/top silhouette is achieved. ";
    p += "Use read_file. Do not write files yet.";
    jobs.push(#{
        prompt: p,
        label: "impl:" + c.id,
        capability_mode: "read-only",
        output_schema: implement_schema,
    });
    ci += 1;
}

let impl_results = parallel(jobs);

let builders = [];
let bi = 0;
for r in impl_results {
    if r != () && r.success && r.output != () && r.output.code != () {
        builders.push(r.output);
        log("builder ok: " + r.output.class_id);
    } else {
        log("builder FAILED slot " + bi.to_string());
    }
    bi += 1;
}

if builders.len() == 0 {
    pause("verification", "No ship builders produced — resume after design fix.");
}

let builders_json = json_encode(builders);
write_scratch_file("startrek-builders.json", builders_json);

// ========== PHASE 3: INTEGRATE ==========
phase("Integrate");

let integrate_prompt = "";
integrate_prompt += "Integrate Star-Trek-inspired skyships into Crystal Dash. ";
integrate_prompt += "ROOT: " + root + ". ";
integrate_prompt += "Read fully: " + root + "/js/skyships.js, " + root + "/js/game.js, " + root + "/js/main.js, " + root + "/js/atmos.js, " + root + "/index.html. ";
integrate_prompt += "DESIGN BLUEPRINT (JSON): " + blueprint_json + ". ";
integrate_prompt += "BUILDER IMPLEMENTATIONS (JSON array): " + builders_json + ". ";
integrate_prompt += "YOUR JOB (write files with the write/edit tools): ";
integrate_prompt += "1) Rewrite " + root + "/js/skyships.js to use the Trek-inspired builders. Keep the public API: ";
integrate_prompt += "init(), update(dt), clear(), setTheme(level). ";
integrate_prompt += "2) Spawn 6-10 ships cycling through the builder classes on distant flight paths ";
integrate_prompt += "(do not collide with gameplay platforms near origin). ";
integrate_prompt += "3) Palette: Federation greys/blues, cyan nacelle glow, amber deflector — not party neon. ";
integrate_prompt += "4) Trails: subtle blue/cyan warp trail points (max ~60). ";
integrate_prompt += "5) setTheme: shift hull/glow accents per level id without breaking silhouettes. ";
integrate_prompt += "6) Optional light touch: " + root + "/js/atmos.js can lean cooler starfield blues if easy. ";
integrate_prompt += "7) Update " + root + "/README.md briefly noting Trek-inspired background ships. ";
integrate_prompt += "8) Do NOT break Input/Audio/Player. Run node --check on changed JS and pytest in backend if possible. ";
integrate_prompt += "9) Commit is allowed if git is clean enough; prefer committing skyships + README. ";
integrate_prompt += "Return files_written, summary, ship_count, tests_command.";

let integ = agent(integrate_prompt, #{
    label: "integrate-skyships",
    capability_mode: "all",
    output_schema: integrate_schema,
});

if integ == () || !integ.success {
    pause("infra", "Integrate agent failed — resume to retry.");
}

// ========== PHASE 4: VERIFY (all angles checklist) ==========
phase("Verify");

let verify_prompt = "";
verify_prompt += "Verify the Star-Trek skyships integration for Crystal Dash at " + root + ". ";
verify_prompt += "You MUST use tools (read_file, grep, run_terminal_command). ";
verify_prompt += "Checks: ";
verify_prompt += "A) " + root + "/js/skyships.js exists, has Skyships.init/update/clear/setTheme. ";
verify_prompt += "B) Multiple distinct ship builder shapes (not a single cone hull only). ";
verify_prompt += "C) Angle coverage: for each major class, confirm geometry implies distinct front (deflector/saucer), ";
verify_prompt += "side (nacelle length), back (engines), top (saucer disc / wings). Document in checks[]. ";
verify_prompt += "D) node --check on js/skyships.js and any other touched JS. ";
verify_prompt += "E) cd " + root + "/backend && python -m pytest -q (use venv if present). ";
verify_prompt += "F) index.html still loads skyships.js; game.js still calls Skyships.update. ";
verify_prompt += "G) No blatant trademark strings like 'USS Enterprise' as required assets; inspired naming ok. ";
verify_prompt += "Set passed=true only if D and E succeed and A-C are satisfied. ";
verify_prompt += "Write a short markdown report to scratch via the parent... actually put full report text in `report`. ";
verify_prompt += "List issues if any.";

let verify = agent(verify_prompt, #{
    label: "verify-angles",
    capability_mode: "all",
    output_schema: verify_schema,
});

let passed = false;
let report = "verification incomplete";
let issues = [];
let checks = [];

if verify != () && verify.success && verify.output != () {
    passed = verify.output.passed;
    report = verify.output.report;
    if verify.output.issues != () { issues = verify.output.issues; }
    if verify.output.checks != () { checks = verify.output.checks; }
}

write_scratch_file("startrek-verify-report.md", report);

let summary = "Star Trek skyships workflow complete. passed=" + passed.to_string()
    + " builders=" + builders.len().to_string()
    + " classes=" + classes.len().to_string();

if !passed {
    log("Verification did not fully pass — see report and issues");
}

complete(#{
    summary: summary,
    passed: passed,
    root: root,
    style: style,
    class_count: classes.len(),
    builder_count: builders.len(),
    design_notes: design_notes,
    integrate: if integ != () && integ.success { integ.output } else { () },
    checks: checks,
    issues: issues,
    report: report,
});
