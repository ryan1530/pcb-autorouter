/* KO/EN 전환. 한국어 원문은 HTML에 들어 있고, 여기에는 영어 번역만 둡니다. */
(function () {
  const EN = {
    "nav.features": "Features", "nav.demo": "Demo", "nav.how": "How it works", "nav.download": "Download", "nav.cta": "Get it",
    "hero.title": 'Finish the placement.<br><span class="grad">We\'ll route it.</span>',
    "hero.lead": "Automatically routes your placed board, runs DRC and connectivity checks, then exports the result.",
    "hero.cta1": "Download", "hero.cta2": "Watch the routing demo", "hero.layers": "2–8 layers",
    "stat1.u": "layers", "stat1.l": "Multilayer input and routing",
    "stat2.u": "formats", "stat2.l": "Input formats · PADS, KiCad, Specctra",
    "stat3.u": "formats", "stat3.l": "Export · ses, asc, kicad_pcb, json, png",
    "stat4.l": "Built-in engine · grid A* + negotiated congestion",
    "statement": "Hundreds of nets. Countless via decisions. Hand the repetitive routing to the engine and stay focused on design intent — with connectivity and DRC checks built in.",
    "demo.eyebrow": "Live demo", "demo.title": "Watch the traces go down.",
    "demo.lead": "Shuffle the placement, then hit Auto-route. Top layer is red, bottom is blue — a via appears wherever a trace changes layers.",
    "demo.top": "Top", "demo.bottom": "Bottom", "demo.shuffle": "New layout", "demo.run": "▶ Auto-route",
    "demo.nets": "Connections", "demo.vias": "Vias", "demo.len": "Length",
    "demo.note": "An illustrative demo. This is a simple router running inside this page to show the idea — not the actual PCB AutoRouter engine (C++ grid A* + negotiated congestion).",
    "feat.eyebrow": "Features", "feat.title": "From routing to verification,<br>in one window.",
    "feat.lead": "Engine, rules, checks, export. Everything you need from opening a board to getting the result file.",
    "f1.tag": "Engine", "f1.h": "A fast C++ engine. Tidy results.",
    "f1.p": "The built-in C++ engine routes with grid A* and negotiated congestion. 45° bends and via reduction give clean, human-looking traces.",
    "f2.tag": "Multilayer", "f2.h": "2–8 layer routing",
    "f2.p": "Inner-layer signal routing, plus GND and power planes tied in with short stubs and vias at each pad.",
    "f3.tag": "Net click", "f3.h": "One net at a time, one click",
    "f3.p": "Click a pad or trace on the board to route just that net. Earlier routing stays put while results stack up.",
    "f4.tag": "High-speed", "f4.h": "Impedance width, 3-W spacing",
    "f4.p": "Calculates trace width from dielectric height, Dk and target impedance, then checks 3-W spacing and differential-pair length mismatch.",
    "f4.eq": "e.g. h 0.2 mm · Dk 4.3 · 50 Ω",
    "f5.tag": "Verify", "f5.h": "No skipped checks",
    "f5.p": "After routing, connectivity and DRC are verified. For PADS, the routing is written into your original file and read back for a five-point round-trip check.",
    "f5.c1": "Connectivity check", "f5.c2": "DRC", "f5.c3": "Design and copper preservation",
    "f6.tag": "Compare", "f6.h": "Side by side with human routing",
    "f6.p": "Open a routed PADS file and overlay the original against the auto-route, or compare them left and right. Same-location ratio, via count and length — all in numbers.",
    "f7.tag": "Export", "f7.h": "Straight into your tools",
    "f7.p": "Results export in formats you can drop right into your existing workflow.",
    "how.eyebrow": "How it works", "how.title": "Three steps is all it takes.",
    "s1.h": "Open a board", "s1.p": "Load a placed PADS ASCII, KiCad 6–10 or Specctra DSN board. Sample boards are bundled so you can try it right away.",
    "s2.h": "Auto-route", "s2.p": "Set power/GND widths, clearance reservation, via reduction and inner-layer use, then run. You can also route zone by zone.", "s2.chip": "By zone · by net",
    "s3.h": "Check and export", "s3.p": "Review connectivity and DRC results, then download in the format you need.",
    "detail.title": "Down to the smallest via.",
    "detail.p": "More vias make a board harder to manufacture. Via reduction and layer assignment trim unnecessary layer changes.",
    "dl.eyebrow": "Get started", "dl.title": "Route a board right now.",
    "dl.lead": "Download it, run it, and it opens in your browser.",
    "dl.meta": "Windows · Python 3.10+ · about 3 MB", "dl.btn": "Download (.zip)",
    "dl.sub": "Sample boards and launch scripts are included.",
    "dl.r1": "Unzip it and install Python 3.10 or later.", "dl.r1s": 'During setup, tick "Add python.exe to PATH".',
    "dl.r2": "— double-click it.", "dl.r3": "Your browser opens at this address.",
    "dl.q1": "Want an installer?", "dl.q2": "Optional"
  };

  const els = () => document.querySelectorAll("[data-i18n],[data-i18n-html]");
  const KO = new Map();
  let lang = "ko";

  function cache() {
    els().forEach(el => KO.set(el, el.hasAttribute("data-i18n-html") ? el.innerHTML : el.textContent));
  }
  function apply(l) {
    lang = l;
    document.documentElement.lang = l;
    els().forEach(el => {
      const key = el.getAttribute("data-i18n") || el.getAttribute("data-i18n-html");
      const html = el.hasAttribute("data-i18n-html");
      const val = l === "en" && EN[key] != null ? EN[key] : KO.get(el);
      if (html) el.innerHTML = val; else el.textContent = val;
    });
    document.querySelectorAll("[data-lang]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.lang === l)));
    document.title = l === "en"
      ? SITE.brand + " — Finish the placement. We'll route it."
      : SITE.brand + " — 배치만 끝내세요. 배선은 자동으로.";
    try { localStorage.setItem("lang", l); } catch (e) {}
    document.dispatchEvent(new CustomEvent("langchange", { detail: l }));
  }

  window.I18N = { init() {
    cache();
    document.querySelectorAll("[data-lang]").forEach(b => b.addEventListener("click", () => apply(b.dataset.lang)));
    let saved = null;
    try { saved = localStorage.getItem("lang"); } catch (e) {}
    const pref = saved || ((navigator.language || "ko").toLowerCase().startsWith("ko") ? "ko" : "en");
    if (pref !== "ko") apply(pref);
  }, get lang() { return lang; } };
})();
