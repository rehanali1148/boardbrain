// Small helper on every lab page: embed mode, the way back to the Reference Lab, the address of the
// open view (so it can be shared), Share and Present buttons, "carry on" history, offline cache.
(function () {
  var q = new URLSearchParams(location.search);
  var root = document.documentElement;
  var embed = q.get("embed") === "1";
  var full = document.querySelector(".bb-full a");
  if (embed) {
    root.classList.add("bb-embed");
    q.delete("embed");
    if (full) full.href = location.pathname + (q.toString() ? "?" + q.toString() : "");
  }
  // Tool folder name, e.g. "circuit" from /reference-lab/circuit/index.html
  var parts = location.pathname.split("/").filter(Boolean);
  if (/\.html$/.test(parts[parts.length - 1] || "")) parts.pop();
  var tool = parts[parts.length - 1] || "";

  // "All tools" goes back to the finder with the student's filters kept when they came from it.
  var back = document.querySelector(".bb-back");
  if (back) {
    back.addEventListener("click", function (e) {
      try {
        var ref = document.referrer ? new URL(document.referrer) : null;
        var home = new URL(back.getAttribute("href"), location.href);
        if (ref && ref.origin === location.origin && ref.pathname.replace(/index\.html$/, "") === home.pathname.replace(/index\.html$/, "") && history.length > 1) {
          e.preventDefault();
          history.back();
        }
      } catch (err) {}
    });
  }

  // ---- recent views, shown on the home page as "Carry on where you left off" ----
  function remember(qs) {
    if (embed) return;
    try {
      var list = JSON.parse(localStorage.getItem("bb-rl-recent") || "[]");
      if (!Array.isArray(list)) list = [];
      list = list.filter(function (r) { return r && !(r.t === tool && r.p === qs); });
      // One entry per visit to a tool: while the student moves around inside it, keep its latest view.
      if (sessionStorage.getItem("bb-rl-visit") === tool && list[0] && list[0].t === tool) list.shift();
      list.unshift({ t: tool, p: qs, at: Date.now() });
      localStorage.setItem("bb-rl-recent", JSON.stringify(list.slice(0, 6)));
      sessionStorage.setItem("bb-rl-visit", tool);
    } catch (err) {}
  }

  // ---- the lab tells us which view is open; keep the address in step so it can be shared ----
  var current = q.toString();
  window.addEventListener("bb:view", function (e) {
    var d = (e && e.detail) || {};
    var p = new URLSearchParams();
    Object.keys(d).forEach(function (k) { if (d[k] !== undefined && d[k] !== null && d[k] !== "") p.set(k, String(d[k])); });
    current = p.toString();
    var shown = new URLSearchParams(current);
    if (embed) shown.set("embed", "1");
    try { history.replaceState(history.state, "", location.pathname + (shown.toString() ? "?" + shown.toString() : "") + location.hash); } catch (err) {}
    if (full) full.href = location.pathname + (current ? "?" + current : "");
    remember(current);
  });
  remember(current);

  function shareUrl() { return location.origin + location.pathname + (current ? "?" + current : ""); }

  // ---- Share and Present buttons in the header ----
  var head = document.querySelector(".bb-top > div");
  if (head && !embed) {
    var bar = document.createElement("div");
    bar.className = "bb-actions";
    var share = document.createElement("button");
    share.type = "button";
    share.className = "bb-act";
    share.textContent = navigator.share ? "Share this page" : "Copy link";
    share.title = "Share a link that opens exactly what is on screen now";
    share.addEventListener("click", function () {
      var url = shareUrl();
      var title = document.title.replace(/ · BoardBrain Reference Lab$/, "");
      var said = function (msg) {
        var old = share.textContent;
        share.textContent = msg;
        setTimeout(function () { share.textContent = old; }, 1600);
      };
      if (navigator.share) {
        navigator.share({ title: title + " · BoardBrain", url: url }).catch(function () {});
      } else if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(url).then(function () { said("Link copied"); }, function () { prompt("Copy this link:", url); });
      } else prompt("Copy this link:", url);
    });
    bar.appendChild(share);
    var fsOk = document.fullscreenEnabled || document.webkitFullscreenEnabled;
    if (fsOk) {
      var present = document.createElement("button");
      present.type = "button";
      present.className = "bb-act";
      present.textContent = "Present";
      present.title = "Full screen for a classroom projector or smart board. Press Esc to leave.";
      present.addEventListener("click", function () {
        var el = document.documentElement;
        if (document.fullscreenElement || document.webkitFullscreenElement) {
          (document.exitFullscreen || document.webkitExitFullscreen).call(document);
          return;
        }
        var req = el.requestFullscreen || el.webkitRequestFullscreen;
        if (req) {
          var r = req.call(el);
          if (r && r.catch) r.catch(function () {});
        }
      });
      var sync = function () {
        var on = !!(document.fullscreenElement || document.webkitFullscreenElement);
        root.classList.toggle("bb-present", on);
        present.textContent = on ? "Leave full screen" : "Present";
      };
      document.addEventListener("fullscreenchange", sync);
      document.addEventListener("webkitfullscreenchange", sync);
      bar.appendChild(present);
    }
    head.appendChild(bar);
  }

  if ("serviceWorker" in navigator && location.protocol === "https:" && !root.hasAttribute("data-no-sw")) {
    navigator.serviceWorker.register("../sw.js", { scope: "../" }).catch(function () {});
  }
})();
