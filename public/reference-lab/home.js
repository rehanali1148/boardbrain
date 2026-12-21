// BoardBrain Reference Lab home: tool cards and the chapter finder.
// Reads window.BB_CATALOG from catalog.js (made by tools/build.mjs). No libraries.
//
// Links into this page:
//   index.html?board=aku-ssc&class=10&subject=Physics   pre-picks the filters
//   index.html?chapter=phy-current-electricity          shows one chapter only
//   index.html?q=heart                                  starts with a search
//   index.html?links=1                                  adds "Copy link" and "Copy embed code" buttons (for BoardBrain staff)
(function () {
  "use strict";
  var C = window.BB_CATALOG;
  if (!C) return;

  var ICONS = {
    body: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/><path d="M8.5 11h2l1-2 1.5 4 1-2h1.5"/>',
    molecule: '<circle cx="7" cy="16" r="2.6"/><circle cx="17" cy="16" r="2.6"/><circle cx="12" cy="7" r="2.6"/><path d="M8.4 13.8l2.3-4.3M15.6 13.8l-2.3-4.3M9.6 16h4.8"/>',
    circuit: '<path d="M13 3L5.5 13.5h5.5L10 21l8.5-11H13z"/>',
    graph: '<path d="M4 4v16h16"/><path d="M7 16c2.5-9 5.5-9 8-3s3 2 4-3"/>',
    code: '<path d="M9 7l-5 5 5 5M15 7l5 5-5 5"/>',
  };
  var KIND = { model: "3D", tool: "Tool", question: "Question", example: "Example", compare: "Compare" };
  var TOOL_NAME = {};
  C.tools.forEach(function (t) { TOOL_NAME[t.id] = t.name; });

  var params = new URLSearchParams(location.search);
  var linksMode = params.get("links") === "1";
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem("bb-rl-filters") || "{}"); } catch (e) {}
  var fromUrl = params.has("board") || params.has("class") || params.has("subject") || params.has("q") || params.has("chapter");
  var state = {
    board: params.get("board") || (fromUrl ? "" : saved.board || ""),
    cls: +(params.get("class") || (fromUrl ? 0 : saved.cls || 0)) || 0,
    subject: params.get("subject") || "",
    q: params.get("q") || "",
    chapter: params.get("chapter") || "",
  };
  var open = {}; // chapters the student expanded

  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  };
  var urlOf = function (it) { return it.t + "/index.html" + (it.p ? "?" + it.p : ""); };
  var boardOf = function (id) { return C.boards.filter(function (b) { return b.id === id; })[0]; };
  // Classes in which a board teaches this item ([] when the board doesn't have it).
  var classesFor = function (it, board) {
    if (!board) return it.c;
    if (it.b && it.b.indexOf(board) < 0) return [];
    if (it.bc) return it.bc[board] || [];
    var bd = boardOf(board);
    return it.c.filter(function (c) { return bd.classes.indexOf(c) >= 0; });
  };
  // "isomers" finds "isomer", "batteries" finds "battery": compare words without their plural ending.
  var stem = function (w) { return w.length > 4 ? w.replace(/(ies)$/, "y").replace(/(es|s)$/, "") : w; };

  // ---- tool cards ----
  $("tools").innerHTML = C.tools
    .map(function (t) {
      return (
        '<a class="tool" style="--c:var(--' + t.id + ')" href="' + t.id + '/index.html">' +
        '<span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24">' + ICONS[t.id] + "</svg></span>" +
        "<span><b>" + esc(t.name) + '</b><span class="meta">' + esc(t.subject) + " · " + esc(t.classes) + '</span><span class="d">' + esc(t.blurb) + "</span></span>" +
        '<span class="go">Open ' + esc(t.name) + " →</span></a>"
      );
    })
    .join("");

  // ---- filters ----
  function chips(el, list, key) {
    el.querySelectorAll(".chip").forEach(function (n) { n.remove(); });
    list.forEach(function (o) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.textContent = o.label;
      b.setAttribute("aria-pressed", String(state[key] === o.value));
      b.addEventListener("click", function () {
        state[key] = state[key] === o.value && o.value !== "" && o.value !== 0 ? (key === "cls" ? 0 : "") : o.value;
        if (key === "board" && state.board) {
          var bd = boardOf(state.board);
          if (state.cls && bd.classes.indexOf(state.cls) < 0) state.cls = 0;
        }
        if (key === "cls" && state.cls && state.board && boardOf(state.board).classes.indexOf(state.cls) < 0) state.board = "";
        state.chapter = "";
        update();
      });
      el.appendChild(b);
    });
  }
  function drawFilters() {
    chips($("f-board"), [{ label: "All", value: "" }].concat(C.boards.map(function (b) { return { label: b.name, value: b.id }; })), "board");
    var classes = state.board ? boardOf(state.board).classes : [9, 10, 11, 12];
    chips($("f-class"), [{ label: "All", value: 0 }].concat(classes.map(function (c) { return { label: "Class " + c, value: c }; })), "cls");
    chips($("f-subject"), [{ label: "All", value: "" }].concat(C.subjects.map(function (s) { return { label: s, value: s }; })), "subject");
  }

  var norm = function (x) { return String(x).toLowerCase().replace(/['’]/g, ""); };
  var has = function (hay, w) { return hay.indexOf(w) >= 0 || hay.indexOf(stem(w)) >= 0; };
  // A word that names an item ("wheatstone") picks that item; a word that only names the chapter ("respiration") keeps the whole chapter.
  function matches(ch, it, words, hits) {
    if (state.chapter && ch.id !== state.chapter) return false;
    if (state.subject && ch.s !== state.subject) return false;
    var cl = classesFor(it, state.board);
    if (!cl.length) return false;
    if (state.cls && cl.indexOf(state.cls) < 0) return false;
    if (words.length) {
      var own = norm(it.l + " " + TOOL_NAME[it.t]);
      var wide = own + " " + norm(ch.n + " " + ch.s + " " + (ch.kw || ""));
      for (var i = 0; i < words.length; i++) if (!has(hits[i] ? own : wide, words[i])) return false;
    }
    return true;
  }

  function copyBtns(it) {
    if (!linksMode) return "";
    return '<span class="copy"><button type="button" data-copy="link" data-u="' + esc(urlOf(it)) + '">Copy link</button>' +
      '<button type="button" data-copy="embed" data-t="' + esc(it.t) + '" data-p="' + esc(it.p) + '" data-l="' + esc(it.l) + '">Copy embed code</button></span>';
  }

  function drawChapters() {
    var words = state.q.toLowerCase().replace(/['’]/g, "").split(/\s+/).filter(Boolean);
    var html = [];
    var nItems = 0;
    var nCh = 0;
    C.chapters.forEach(function (ch) {
      var hits = words.map(function (w) { return ch.items.some(function (it) { return has(norm(it.l + " " + TOOL_NAME[it.t]), w); }); });
      var its = ch.items.filter(function (it) { return matches(ch, it, words, hits); });
      if (!its.length) return;
      nCh++;
      nItems += its.length;
      var rows = its.filter(function (it) { return it.k !== "molecule"; });
      var mols = its.filter(function (it) { return it.k === "molecule"; });
      var tools = {};
      its.forEach(function (it) { tools[it.t] = 1; });
      var cls = {};
      its.forEach(function (it) { classesFor(it, state.board).forEach(function (c) { cls[c] = 1; }); });
      var isOpen = open[ch.id] || words.length || state.chapter === ch.id;
      var maxRows = isOpen ? rows.length : 5;
      var maxMols = isOpen ? mols.length : 10;
      var h = '<article class="ch" id="ch-' + esc(ch.id) + '">';
      h += "<h3>" + esc(ch.n) + "</h3>";
      h += '<div class="sub"><span class="pill">' + esc(ch.s) + "</span><span>Class " + Object.keys(cls).sort(function (a, b) { return a - b; }).join(", ") + "</span><span>" +
        Object.keys(tools).map(function (t) { return esc(TOOL_NAME[t]); }).join(" · ") + "</span>" +
        (linksMode ? '<span><button type="button" class="more" data-copy="link" data-u="index.html?chapter=' + esc(ch.id) + '">Copy chapter link</button></span>' : "") + "</div>";
      if (rows.length) {
        h += '<ul class="items">';
        rows.slice(0, maxRows).forEach(function (it) {
          h += '<li><a class="it" href="' + esc(urlOf(it)) + '"><span class="badge k-' + it.k + '" style="--c:var(--' + it.t + ')">' + KIND[it.k] + '</span><span class="t">' + esc(it.l) + '</span><span class="arr" aria-hidden="true">→</span></a>' + copyBtns(it) + "</li>";
        });
        h += "</ul>";
      }
      if (mols.length) {
        h += '<div class="chips"><span class="lead">3D models in this chapter</span>';
        mols.slice(0, maxMols).forEach(function (it) {
          h += '<a class="mchip" href="' + esc(urlOf(it)) + '">' + esc(it.l) + "</a>";
          if (linksMode) h += copyBtns(it);
        });
        h += "</div>";
      }
      var hidden = Math.max(0, rows.length - maxRows) + Math.max(0, mols.length - maxMols);
      if (hidden) h += '<button type="button" class="more" data-open="' + esc(ch.id) + '">Show ' + hidden + " more</button>";
      h += "</article>";
      html.push(h);
    });
    $("chapters").innerHTML = html.length ? html.join("") : '<p class="empty">Nothing matches yet. Try another word, or pick "All".</p>';
    var bits = [];
    if (state.board) bits.push(boardOf(state.board).name);
    if (state.cls) bits.push("Class " + state.cls);
    if (state.subject) bits.push(state.subject);
    $("count").textContent = nItems ? nItems + (nItems === 1 ? " link" : " links") + " in " + nCh + (nCh === 1 ? " chapter" : " chapters") + (bits.length ? " for " + bits.join(", ") : "") : "";
    if (nItems && !state.board && !state.q && !state.chapter) $("count").textContent += ". Pick your board and class to see only your own chapters.";
  }

  function update() {
    drawFilters();
    drawChapters();
    var p = new URLSearchParams();
    if (state.board) p.set("board", state.board);
    if (state.cls) p.set("class", String(state.cls));
    if (state.subject) p.set("subject", state.subject);
    if (state.q) p.set("q", state.q);
    if (state.chapter) p.set("chapter", state.chapter);
    if (linksMode) p.set("links", "1");
    var qs = p.toString();
    try { history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + location.hash); } catch (e) {}
    try { localStorage.setItem("bb-rl-filters", JSON.stringify({ board: state.board, cls: state.cls })); } catch (e) {}
  }

  $("chapters").addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("button");
    if (!b) return;
    if (b.dataset.open) {
      open[b.dataset.open] = true;
      drawChapters();
      return;
    }
    if (b.dataset.copy) copy(b);
  });
  $("linksnote").addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("button[data-copy]");
    if (b) copy(b);
  });

  function abs(u) { return new URL(u, location.href).href; }
  function copy(b) {
    var text;
    if (b.dataset.copy === "link") text = abs(b.dataset.u);
    else if (b.dataset.copy === "script") text = '<script src="' + abs("embed.js") + '" defer></script>';
    else text = '<div class="bb-lab" data-tool="' + b.dataset.t + '" data-params="' + b.dataset.p + '" data-title="' + esc(b.dataset.l) + '"></div>\n<script src="' + abs("embed.js") + '" defer></script>';
    var done = function () {
      var old = b.textContent;
      b.textContent = "Copied";
      setTimeout(function () { b.textContent = old; }, 1400);
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, function () { prompt("Copy this:", text); });
    else prompt("Copy this:", text);
  }

  var qBox = $("f-q");
  qBox.value = state.q;
  var timer;
  qBox.addEventListener("input", function () {
    clearTimeout(timer);
    timer = setTimeout(function () {
      state.q = qBox.value.trim();
      state.chapter = "";
      update();
    }, 120);
  });

  if (linksMode)
    $("linksnote").innerHTML =
      '<p class="linksnote"><b>Link mode.</b> Each row has a link to paste into a BoardBrain chapter page, and an embed code that shows a card or the tool itself on that page. ' +
      'The embed codes all use one script, which a page needs only once: <button type="button" class="more" data-copy="script">Copy script tag</button>. Students never see this mode.</p>';

  // ---- carry on where you left off (lab pages record the last views in this browser) ----
  (function recent() {
    var box = $("recent");
    if (!box) return;
    var list = [];
    try { list = JSON.parse(localStorage.getItem("bb-rl-recent") || "[]"); } catch (e) {}
    if (!Array.isArray(list)) list = [];
    var html = [];
    list.slice(0, 4).forEach(function (r) {
      if (!r || !TOOL_NAME[r.t]) return;
      var have = new URLSearchParams(r.p || "");
      var best = null;
      var bestN = 0;
      C.chapters.forEach(function (ch) {
        ch.items.forEach(function (it) {
          if (it.t !== r.t) return;
          var want = new URLSearchParams(it.p || "");
          var n = 0;
          var ok = true;
          want.forEach(function (v, k) { if (have.get(k) === v) n++; else ok = false; });
          if (ok && n > bestN) { best = it; bestN = n; }
        });
      });
      var label = best ? best.l : "Open " + TOOL_NAME[r.t];
      html.push('<a class="rchip" style="--c:var(--' + esc(r.t) + ')" href="' + esc(r.t + "/index.html" + (r.p ? "?" + r.p : "")) + '"><b>' + esc(TOOL_NAME[r.t]) + "</b><span>" + esc(label) + "</span></a>");
    });
    if (!html.length) return;
    box.innerHTML = '<h2 class="h3">Carry on where you left off</h2><div class="recent">' + html.join("") +
      '</div><button type="button" class="more" id="recent-clear">Clear this list</button>';
    box.hidden = false;
    $("recent-clear").addEventListener("click", function () {
      try { localStorage.removeItem("bb-rl-recent"); } catch (e) {}
      box.hidden = true;
    });
  })();

  $("finder").hidden = false;
  update();
  if (state.chapter) {
    var el = $("ch-" + state.chapter);
    if (el) el.scrollIntoView();
  }

  if ("serviceWorker" in navigator && location.protocol === "https:" && !document.documentElement.hasAttribute("data-no-sw")) navigator.serviceWorker.register("sw.js").catch(function () {});
})();
