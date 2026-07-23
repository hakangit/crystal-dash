"use strict";
/**
 * Progress + high-score saving via FastAPI backend.
 * Degrades gracefully when the server isn't running (file:// play).
 */
const CrystalSave = (() => {
  const API = location.protocol.startsWith("http")
    ? "/api"
    : "http://localhost:8000/api";

  const LS_PROFILE = "crystal-dash.profileId";
  const LS_BEST = "crystal-dash.bestScore";

  let profileId = null;
  let enabled = false;
  let profiles = [];
  let basePlaytime = 0;
  let sessionStartMs = 0;
  let bestScore = parseInt(localStorage.getItem(LS_BEST) || "0", 10) || 0;

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  async function api(path, opts = {}) {
    const r = await fetch(API + path, {
      headers: { "Content-Type": "application/json" },
      ...opts,
    });
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  }

  function playtimeSeconds() {
    const live = sessionStartMs ? (performance.now() - sessionStartMs) / 1000 : 0;
    return Math.round(basePlaytime + live);
  }

  function selectProfile(id) {
    profileId = id;
    localStorage.setItem(LS_PROFILE, String(id));
    document.querySelectorAll("#profilePicker .pp-btn").forEach((b) =>
      b.classList.toggle("sel", b.dataset.id === String(id)));
  }

  function renderPicker() {
    const box = document.getElementById("profilePicker");
    if (!box) return;
    box.innerHTML = "";
    const title = document.createElement("div");
    title.className = "pp-title";
    title.textContent = enabled ? "Who's playing?" : "Play offline (saves local only)";
    box.appendChild(title);

    const row = document.createElement("div");
    row.className = "pp-row";

    if (enabled && profiles.length) {
      for (const p of profiles) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "pp-btn" + (String(p.id) === String(profileId) ? " sel" : "");
        b.dataset.id = String(p.id);
        const best = p.best_score != null ? p.best_score : 0;
        b.innerHTML = escapeHtml(p.name) +
          (best ? ` <small style="opacity:.7">★${best}</small>` : "");
        b.addEventListener("click", () => selectProfile(p.id));
        row.appendChild(b);
      }
    }

    const add = document.createElement("button");
    add.type = "button";
    add.className = "pp-btn pp-new";
    add.textContent = "+ New player";
    add.addEventListener("click", async () => {
      let name = "Zoe";
      try {
        name = window.prompt("Player name:", "Zoe") || name;
      } catch (_) { /* blocked */ }
      name = (name || "Player").trim() || "Player";
      if (enabled) {
        try {
          const prof = await api("/profiles", {
            method: "POST",
            body: JSON.stringify({ name }),
          });
          profiles = await api("/profiles");
          selectProfile(prof.id);
          renderPicker();
          return;
        } catch (_) { /* fall through offline */ }
      }
      // offline: fake local profile
      profileId = "local:" + name;
      localStorage.setItem(LS_PROFILE, String(profileId));
      localStorage.setItem("crystal-dash.localName", name);
      renderPicker();
    });
    row.appendChild(add);
    box.appendChild(row);
  }

  async function init() {
    sessionStartMs = performance.now();
    try {
      await api("/health");
      enabled = true;
      profiles = await api("/profiles");
      const stored = localStorage.getItem(LS_PROFILE);
      if (stored && profiles.some((p) => String(p.id) === stored)) {
        profileId = parseInt(stored, 10);
      } else if (profiles.length) {
        profileId = profiles[0].id;
        localStorage.setItem(LS_PROFILE, String(profileId));
      }
      // load best from selected profile if present
      if (profileId) {
        try {
          const save = await api("/profiles/" + profileId + "/save");
          if (save.exists && save.best_score != null) {
            bestScore = Math.max(bestScore, save.best_score);
            basePlaytime = save.playtime_seconds || 0;
          }
        } catch (_) { /* ok */ }
      }
    } catch (_) {
      enabled = false;
      const stored = localStorage.getItem(LS_PROFILE);
      if (stored) profileId = stored;
    }
    renderPicker();
    return { enabled, profileId, bestScore };
  }

  async function ensureProfile() {
    if (profileId) return profileId;
    if (!enabled) {
      profileId = "local:Player";
      return profileId;
    }
    const prof = await api("/profiles", {
      method: "POST",
      body: JSON.stringify({ name: "Player" }),
    });
    profileId = prof.id;
    localStorage.setItem(LS_PROFILE, String(profileId));
    return profileId;
  }

  async function saveProgress(stateSummary) {
    const score = stateSummary.score || 0;
    if (score > bestScore) {
      bestScore = score;
      localStorage.setItem(LS_BEST, String(bestScore));
    }
    if (!enabled) return { offline: true, bestScore };

    try {
      await ensureProfile();
      if (typeof profileId === "string" && profileId.startsWith("local:")) {
        return { offline: true, bestScore };
      }
      const body = {
        state: {
          lastLevel: stateSummary.level || 1,
          lastLevelName: stateSummary.levelName || "",
          gems: stateSummary.gems || 0,
          gemsTotal: stateSummary.gemsTotal || 0,
          finished: !!stateSummary.finished,
        },
        best_score: bestScore,
        last_score: score,
        level_reached: stateSummary.level || 1,
        playtime_seconds: playtimeSeconds(),
      };
      await api("/profiles/" + profileId + "/save", {
        method: "PUT",
        body: JSON.stringify(body),
      });
      return { ok: true, bestScore };
    } catch (e) {
      return { error: String(e), bestScore };
    }
  }

  function getBest() {
    return bestScore;
  }

  function isEnabled() {
    return enabled;
  }

  return {
    init,
    renderPicker,
    selectProfile,
    saveProgress,
    getBest,
    isEnabled,
    playtimeSeconds,
  };
})();
