/*
 * BoardBrain Reference Lab: show a lab on any BoardBrain page.
 *
 *   <div class="bb-lab" data-tool="body" data-params="organ=heart" data-title="The heart in 3D"></div>
 *   <script src="/reference-lab/embed.js" defer></script>
 *
 * data-tool    body | molecule | circuit | graph | code
 * data-params  the part after "?" in a Reference Lab link (optional)
 * data-title   words on the card (optional)
 * data-mode    "card" (default): a light card that opens the lab on its own page. Best on phones.
 *              "frame": the lab inside the page. It loads only when the student taps Start,
 *              so the chapter page stays light.
 * data-height  frame height, any CSS length (default min(85vh, 820px))
 *
 * Pages that draw content later (React, Next.js) can call window.BBLab.mount(element) or window.BBLab.scan().
 */
(function () {
  "use strict";
  var me = document.currentScript;
  var base = me ? me.src.replace(/embed\.js([?#].*)?$/, "") : "/reference-lab/";
  var TOOLS = {
    body: ["3D Body", "#c4313b", "Biology"],
    molecule: ["Molecule Lab", "#0b7a6d", "Chemistry"],
    circuit: ["Circuit Lab", "#9a5b00", "Physics"],
    graph: ["Graph Lab", "#3657cf", "Maths and Physics"],
    code: ["Code Visualiser", "#7d43b5", "Computer Science"],
  };
  var css =
    ".bb-lab-card{display:flex;align-items:center;gap:12px;border:1px solid #dde3ef;border-radius:14px;padding:12px 14px;margin:12px 0;text-decoration:none;color:inherit;background:#fff;font-family:inherit}" +
    ".bb-lab-card:hover{border-color:var(--bb-c)}.bb-lab-card i{flex:none;width:44px;height:44px;border-radius:10px;background:var(--bb-c);color:#fff;display:grid;place-items:center;font:700 20px/1 system-ui;font-style:normal}" +
    ".bb-lab-card b{display:block;font-size:16px;line-height:1.3}.bb-lab-card small{display:block;color:#4a5368;font-size:13px}.bb-lab-card em{margin-left:auto;font-style:normal;font-weight:700;color:#1d4ed8;white-space:nowrap}" +
    ".bb-lab-frame{border:1px solid #dde3ef;border-radius:14px;overflow:hidden;margin:12px 0}.bb-lab-frame iframe{display:block;width:100%;border:0}" +
    "@media (prefers-color-scheme:dark){.bb-lab-card{background:#121a2e;border-color:#26314d}.bb-lab-card small{color:#a9b2c7}.bb-lab-card em{color:#8fb0ff}.bb-lab-frame{border-color:#26314d}}";
  function addCss() {
    if (document.getElementById("bb-lab-css")) return;
    var s = document.createElement("style");
    s.id = "bb-lab-css";
    s.textContent = css;
    document.head.appendChild(s);
  }
  function text(el, t) {
    var n = document.createElement(el);
    n.textContent = t;
    return n;
  }
  function mount(el) {
    if (!el || el.getAttribute("data-bb-done")) return;
    var id = el.getAttribute("data-tool");
    var tool = TOOLS[id];
    if (!tool) return;
    el.setAttribute("data-bb-done", "1");
    addCss();
    var p = (el.getAttribute("data-params") || "").replace(/^\?/, "");
    var url = base + id + "/index.html" + (p ? "?" + p : "");
    var title = el.getAttribute("data-title") || tool[0];
    var card = document.createElement(el.getAttribute("data-mode") === "frame" ? "button" : "a");
    card.className = "bb-lab-card";
    card.style.setProperty("--bb-c", tool[1]);
    var icon = text("i", tool[0].charAt(0));
    icon.setAttribute("aria-hidden", "true");
    var words = document.createElement("span");
    words.appendChild(text("b", title));
    words.appendChild(text("small", tool[0] + " · " + tool[2]));
    card.appendChild(icon);
    card.appendChild(words);
    el.textContent = "";
    if (card.tagName === "A") {
      card.href = url;
      card.appendChild(text("em", "Open →"));
      el.appendChild(card);
      return;
    }
    card.type = "button";
    card.style.width = "100%";
    card.style.textAlign = "left";
    card.style.cursor = "pointer";
    card.appendChild(text("em", "Start ▶"));
    card.addEventListener("click", function () {
      var box = document.createElement("div");
      box.className = "bb-lab-frame";
      var f = document.createElement("iframe");
      f.src = url + (p ? "&" : "?") + "embed=1";
      f.title = title;
      f.allow = "fullscreen";
      f.style.height = el.getAttribute("data-height") || "min(85vh, 820px)";
      box.appendChild(f);
      el.replaceChild(box, card);
      f.focus();
    });
    el.appendChild(card);
  }
  function scan(root) {
    (root || document).querySelectorAll(".bb-lab").forEach(mount);
  }
  window.BBLab = { mount: mount, scan: scan, base: base };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { scan(); });
  else scan();
})();
