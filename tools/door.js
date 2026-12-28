/* The way out when Cloudflare is held back. Inline and first in the page, in old syntax, because it has to work when nothing else arrives.
   Some providers (Russia since 2025) let only the first 16 KB of a Cloudflare site through. Then, and only then, the player is sent to the
   spare address. Telegram answers a Mini App only on the address its bot opens, so nobody is ever moved while the app works. */
(function () {
  var A = "{{HOME}}", B = "{{SPARE}}", h = location.href, DAY = 864e5, hash = location.hash;
  function mem(k, v) { try { if (v === undefined) return localStorage.getItem("brilliant:" + k); if (v === null) localStorage.removeItem("brilliant:" + k); else localStorage.setItem("brilliant:" + k, v); } catch (e) { } return null; }
  if (h.indexOf(A) !== 0 || !window.Promise || !window.fetch || !window.ReadableStream || navigator.onLine === false) return;
  function go() { location.replace(B + location.search + hash); }
  /* reads a whole file of 58 KB; false when nothing comes for `quiet` ms */
  function whole(u, quiet) { return new Promise(function (ok) { var t, end = function (v) { clearTimeout(t); ok(v); }, tick = function () { clearTimeout(t); t = setTimeout(function () { end(false); }, quiet); }; tick(); fetch(u + "assets/icon-192.png?p=" + Date.now(), { cache: "no-store", credentials: "omit" }).then(function (r) { if (!r.ok) return end(false); var d = r.body.getReader(), n = 0; (function next() { d.read().then(function (x) { if (x.done) return end(n > 4e4); n += x.value.length; tick(); next(); }, function () { end(false); }); })(); }, function () { end(false); }); }); }
  var d = Date.now() - (+mem("out") || 0); if (d >= 0 && d < DAY && !(navigator.serviceWorker && navigator.serviceWorker.controller)) return go();
  setTimeout(function () {
    if (window.brilliantUp || navigator.onLine === false) return;
    whole(A, 7000).then(function (y) { if (y || window.brilliantUp) return; whole(B, 8000).then(function (z) { if (!z || window.brilliantUp) return; mem("out", Date.now()); go(); }); });
  }, 9000);
})();
