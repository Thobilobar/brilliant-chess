/* Runs before anything is drawn: last-used colours, language and direction, so the first frame already looks right.
 * It is written for old browsers on purpose. If the app cannot start, it says why and what to do, in the player's language.
 * SPDX-License-Identifier: GPL-3.0-or-later */
(function () {
  var r = document.documentElement, W = {
 "en": [
  "Reload",
  "This is taking longer than usual. The first visit downloads the app, later ones open at once.",
  "The connection dropped while loading. Check your internet and reload.",
  "This phone's browser is too old for the app. Update Chrome or Android System WebView in the Play Store, or update iOS, then open the app again.",
  "The app could not start. Your games are safe. Reload, or close Telegram fully and open it again."
 ],
 "ru": [
  "Перезагрузить",
  "Загрузка идёт дольше обычного. В первый раз приложение скачивается, потом открывается сразу.",
  "Связь прервалась во время загрузки. Проверьте интернет и перезагрузите.",
  "Браузер этого телефона слишком старый. Обновите Chrome или Android System WebView в Play Маркете либо iOS и откройте приложение снова.",
  "Приложение не запустилось. Ваши партии сохранены. Перезагрузите его или полностью закройте Telegram и откройте снова."
 ],
 "uk": [
  "Перезавантажити",
  "Завантаження триває довше, ніж зазвичай. Першого разу застосунок завантажується, далі відкривається одразу.",
  "Зв'язок перервався під час завантаження. Перевірте інтернет і перезавантажте.",
  "Браузер цього телефона застарий. Оновіть Chrome або Android System WebView у Play Маркеті чи iOS і відкрийте застосунок знову.",
  "Застосунок не запустився. Ваші партії збережено. Перезавантажте його або повністю закрийте Telegram і відкрийте знову."
 ],
 "pt": [
  "Recarregar",
  "Está demorando mais que o normal. A primeira visita baixa o app, as próximas abrem na hora.",
  "A conexão caiu durante o carregamento. Verifique a internet e recarregue.",
  "O navegador deste celular é antigo demais. Atualize o Chrome ou o Android System WebView na Play Store, ou o iOS, e abra o app de novo.",
  "O app não conseguiu iniciar. Suas partidas estão salvas. Recarregue ou feche o Telegram por completo e abra de novo."
 ],
 "es": [
  "Recargar",
  "Está tardando más de lo normal. La primera visita descarga la app, las siguientes se abren al instante.",
  "Se cortó la conexión durante la carga. Revisa tu internet y recarga.",
  "El navegador de este teléfono es demasiado antiguo. Actualiza Chrome o Android System WebView en Play Store, o iOS, y abre la app otra vez.",
  "La app no pudo iniciarse. Tus partidas están a salvo. Recarga, o cierra Telegram del todo y ábrelo de nuevo."
 ],
 "id": [
  "Muat ulang",
  "Ini lebih lama dari biasanya. Kunjungan pertama mengunduh aplikasi, berikutnya langsung terbuka.",
  "Koneksi terputus saat memuat. Periksa internet lalu muat ulang.",
  "Browser ponsel ini terlalu lama. Perbarui Chrome atau Android System WebView di Play Store, atau perbarui iOS, lalu buka lagi.",
  "Aplikasi tidak bisa dimulai. Permainanmu aman. Muat ulang, atau tutup Telegram sepenuhnya lalu buka lagi."
 ],
 "hi": [
  "फिर से लोड करें",
  "इसमें सामान्य से ज़्यादा समय लग रहा है। पहली बार ऐप डाउनलोड होता है, बाद में तुरंत खुलता है।",
  "लोड होते समय कनेक्शन टूट गया। इंटरनेट जाँचें और फिर से लोड करें।",
  "इस फ़ोन का ब्राउज़र बहुत पुराना है। Play Store में Chrome या Android System WebView अपडेट करें, या iOS अपडेट करें, फिर ऐप खोलें।",
  "ऐप शुरू नहीं हो सका। आपकी बाज़ियाँ सुरक्षित हैं। फिर से लोड करें, या Telegram को पूरी तरह बंद करके दोबारा खोलें।"
 ],
 "fil": [
  "I-reload",
  "Mas matagal ito kaysa karaniwan. Dina-download ang app sa unang bukas, agad na ito sa susunod.",
  "Naputol ang koneksyon habang naglo-load. Tingnan ang internet at mag-reload.",
  "Masyadong luma ang browser ng teleponong ito. I-update ang Chrome o Android System WebView sa Play Store, o ang iOS, saka buksan muli ang app.",
  "Hindi nakapagsimula ang app. Ligtas ang mga laro mo. Mag-reload, o isara nang buo ang Telegram at buksan muli."
 ],
 "tr": [
  "Yeniden yükle",
  "Bu her zamankinden uzun sürüyor. İlk ziyarette uygulama indirilir, sonrakilerde hemen açılır.",
  "Yüklenirken bağlantı koptu. İnternetini kontrol edip yeniden yükle.",
  "Bu telefonun tarayıcısı uygulama için çok eski. Play Store'dan Chrome'u veya Android System WebView'ı ya da iOS'u güncelle, sonra tekrar aç.",
  "Uygulama başlatılamadı. Oyunların güvende. Yeniden yükle ya da Telegram'ı tamamen kapatıp tekrar aç."
 ],
 "ar": [
  "إعادة التحميل",
  "يستغرق هذا وقتًا أطول من المعتاد. الزيارة الأولى تنزّل التطبيق، وبعدها يفتح فورًا.",
  "انقطع الاتصال أثناء التحميل. تحقق من الإنترنت ثم أعد التحميل.",
  "متصفح هذا الهاتف قديم جدًا. حدّث Chrome أو Android System WebView من متجر Play، أو حدّث iOS، ثم افتح التطبيق من جديد.",
  "تعذّر تشغيل التطبيق. مبارياتك محفوظة. أعد التحميل، أو أغلق تيليجرام تمامًا وافتحه من جديد."
 ],
 "fa": [
  "بارگذاری دوباره",
  "این بار بیشتر از معمول طول می‌کشد. بار اول برنامه دانلود می‌شود و بعد از آن فوری باز می‌شود.",
  "هنگام بارگذاری اتصال قطع شد. اینترنت را بررسی کن و دوباره بارگذاری کن.",
  "مرورگر این گوشی خیلی قدیمی است. Chrome یا Android System WebView را از Play Store یا iOS را به‌روز کن و برنامه را دوباره باز کن.",
  "برنامه اجرا نشد. بازی‌هایت محفوظ‌اند. دوباره بارگذاری کن، یا تلگرام را کامل ببند و باز کن."
 ],
 "ur": [
  "دوبارہ لوڈ کریں",
  "اس میں معمول سے زیادہ وقت لگ رہا ہے۔ پہلی بار ایپ ڈاؤن لوڈ ہوتی ہے، بعد میں فوراً کھلتی ہے۔",
  "لوڈ ہوتے ہوئے رابطہ ٹوٹ گیا۔ انٹرنیٹ دیکھیں اور دوبارہ لوڈ کریں۔",
  "اس فون کا براؤزر بہت پرانا ہے۔ Play Store سے Chrome یا Android System WebView، یا iOS اپ ڈیٹ کریں، پھر ایپ دوبارہ کھولیں۔",
  "ایپ شروع نہیں ہو سکی۔ آپ کی بازیاں محفوظ ہیں۔ دوبارہ لوڈ کریں، یا ٹیلیگرام مکمل بند کر کے پھر کھولیں۔"
 ],
 "vi": [
  "Tải lại",
  "Lần này lâu hơn bình thường. Lần đầu ứng dụng được tải về, những lần sau sẽ mở ngay.",
  "Mất kết nối khi đang tải. Hãy kiểm tra mạng rồi tải lại.",
  "Trình duyệt của máy này quá cũ. Hãy cập nhật Chrome hoặc Android System WebView trên Play Store, hoặc cập nhật iOS, rồi mở lại ứng dụng.",
  "Ứng dụng không khởi động được. Các ván cờ của bạn vẫn an toàn. Hãy tải lại, hoặc đóng hẳn Telegram rồi mở lại."
 ]
};
  try {
    var raw = location.hash.indexOf("tgWebAppData") > 0 ? location.hash : "", s = JSON.parse(localStorage.getItem("brilliant:look") || "null"), m = decodeURIComponent(decodeURIComponent(raw)).match(/"language_code":\s*"([a-z]{2,3})/), c = (m ? m[1] : navigator.language || "en").toLowerCase().split("-")[0];
    r.lang = W[c] ? c : { in: "id", tl: "fil" }[c] || "en";
    if (s) { if (s.mode === "light" || s.mode === "dark") r.dataset.mode = s.mode; if (W[s.lang]) r.lang = s.lang; for (var k in s.vars || {}) if (/^--[a-z0-9-]+$/.test(k) && /^#[0-9a-f]{6}$/i.test(s.vars[k])) r.style.setProperty(k, s.vars[k]); }
    else if (matchMedia("(prefers-color-scheme: light)").matches) r.dataset.mode = "light";
  } catch (e) { if (!W[r.lang]) r.lang = "en"; }
  if (/^(ar|fa|ur)$/.test(r.lang)) r.dir = "rtl";
  /* small gaps in older phones */
  if (!self.structuredClone) self.structuredClone = function (x) { return x === undefined ? x : JSON.parse(JSON.stringify(x)); };
  [Array, String].forEach(function (T) { if (!T.prototype.at) Object.defineProperty(T.prototype, "at", { value: function (i) { return this[i < 0 ? this.length + i : i]; }, writable: true, configurable: true }); });
  if (r.lang !== "en") { var l = document.createElement("link"); l.rel = "modulepreload"; l.href = "js/lang/" + r.lang + ".js"; document.head.appendChild(l); }
  var said = false;
  function say(n) {
    var a = document.querySelector("#app .splash"); if (!a) return; var w = W[r.lang] || W.en, p = a.querySelector("p"), b = a.querySelector("button"); if (said && n === 1) return; said = true;
    if (!p) { p = document.createElement("p"); p.setAttribute("role", "status"); a.appendChild(p); } p.textContent = w[n];
    if (!b) { b = document.createElement("button"); b.className = "btn gold"; b.style.width = "auto"; b.textContent = w[0]; a.appendChild(b); }
    b.onclick = function () { var go = function () { location.reload(); }; try { navigator.serviceWorker.getRegistrations().then(function (l) { return Promise.all(l.filter(function (x) { return x.scope === new URL("./", location.href).href; }).map(function (x) { return x.unregister(); })); }).then(go, go); } catch (e) { go(); } };
  }
  self.addEventListener("error", function (e) {
    var t = e.target; if (t && t !== self && t.tagName === "SCRIPT" && t.type === "module") say(2);
    else if (e.message && (!e.filename || e.filename.indexOf(location.origin) === 0)) say(/SyntaxError/.test(e.message) && !/export|import/i.test(e.message) ? 3 : 4);
  }, true);
  self.addEventListener("unhandledrejection", function () { say(navigator.onLine ? 4 : 2); });
  document.addEventListener("DOMContentLoaded", function () { if (!("noModule" in document.createElement("script")) || !self.WebAssembly) say(3); });
  setTimeout(function () { say(navigator.onLine ? 1 : 2); }, 12000);
})();
