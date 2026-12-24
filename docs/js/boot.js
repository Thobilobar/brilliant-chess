/* Runs before anything is drawn: last-used colours and direction, so the first frame already looks right.
 * If the app cannot start, it offers a clean reload. SPDX-License-Identifier: GPL-3.0-or-later */
(() => {
  const r = document.documentElement;
  try {
    const s = JSON.parse(localStorage.getItem("brilliant:look") || "null");
    if (s) { if (s.mode === "light" || s.mode === "dark") r.dataset.mode = s.mode; if (/^[a-z]{2}$/.test(s.lang)) r.lang = s.lang; if (s.dir === "rtl") r.dir = "rtl"; for (const [k, v] of Object.entries(s.vars || {})) if (/^--[a-z0-9-]+$/.test(k) && /^#[0-9a-f]{6}$/i.test(v)) r.style.setProperty(k, v); }
    else if (matchMedia("(prefers-color-scheme: light)").matches) r.dataset.mode = "light";
  } catch {}
  const words = { ru: "Перезагрузить", fa: "بارگذاری دوباره", ar: "إعادة التحميل", es: "Recargar" };
  setTimeout(() => {
    const a = document.getElementById("app"); if (!a || !a.querySelector(".splash")) return;
    const b = document.createElement("button"); b.className = "btn gold"; b.style.width = "auto"; b.textContent = words[r.lang] || "Reload";
    b.onclick = async () => { try { for (const x of await navigator.serviceWorker.getRegistrations()) if (x.scope === new URL("./", location.href).href) await x.unregister(); } catch {} location.reload(); };
    a.querySelector(".splash").append(b);
  }, 12000);
})();
