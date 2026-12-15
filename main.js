/* ============================================================
   KALMS — one-pager behaviour. Vanilla, no dependencies.
   ============================================================ */
(function () {
  "use strict";

  /* ---- Sticky header state ---- */
  var header = document.querySelector(".site-header");
  if (header) {
    var onScroll = function () {
      header.classList.toggle("scrolled", window.scrollY > 8);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* ---- Mobile nav ---- */
  var toggle = document.querySelector(".nav-toggle");
  var mobileNav = document.getElementById("mobile-nav");
  if (toggle && mobileNav) {
    toggle.addEventListener("click", function () {
      var open = mobileNav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
    });
    mobileNav.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () {
        mobileNav.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* ---- Standard-Cases carousel tabs ---- */
  document.querySelectorAll("[data-carousel]").forEach(function (car) {
    var tabs = car.querySelectorAll(".tab");
    var panels = car.querySelectorAll(".carousel-track");
    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        var key = tab.dataset.tab;
        tabs.forEach(function (t) {
          var active = t === tab;
          t.classList.toggle("is-active", active);
          t.setAttribute("aria-selected", String(active));
        });
        panels.forEach(function (p) {
          p.classList.toggle("is-active", p.dataset.panel === key);
        });
      });
    });
  });

  /* ---- Static project inquiry form -> structured mailto ---- */
  var form = document.querySelector("[data-contact-form]");
  if (form) {
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var name = (form.querySelector('[name="name"]') || {}).value || "";
      var company = (form.querySelector('[name="company"]') || {}).value || "";
      var email = (form.querySelector('[name="email"]') || {}).value || "";
      var phone = (form.querySelector('[name="phone"]') || {}).value || "";
      var msg = (form.querySelector('[name="message"]') || {}).value || "";

      var subject = "Flightcase-Anfrage" + (company.trim() ? " – " + company.trim() : name.trim() ? " – " + name.trim() : "");
      var lines = [
        "Hallo KALMS-Team,",
        "",
        "ich möchte ein Flightcase anfragen:",
        "",
        msg.trim() || "(Beschreibung / Maße / Fotos bitte ergänzen)",
        "",
        "--- Kontaktdaten ---",
        "Name: " + (name.trim() || "–"),
        "Unternehmen: " + (company.trim() || "–"),
        "E-Mail: " + (email.trim() || "–"),
        "Telefon: " + (phone.trim() || "–"),
        "",
        "(Hinweis: Fotos, Skizzen oder CAD-Daten können Sie direkt an diese E-Mail anhängen.)"
      ];
      var mailto = "mailto:i.tuzhaev@kalms.de?cc=t.schrickel@kalms.de&subject=" +
        encodeURIComponent(subject) +
        "&body=" + encodeURIComponent(lines.join("\n"));

      var status = form.querySelector("[data-form-status]");
      if (status) {
        status.textContent = "Ihr E-Mail-Programm öffnet sich mit Ihrer ausgefüllten Anfrage — Fotos/CAD-Daten einfach anhängen.";
      }
      window.location.href = mailto;
    });
  }

  /* ---- Reveal-on-scroll (only when JS runs → no-JS stays visible) ---- */
  if ("IntersectionObserver" in window) {
    var targets = document.querySelectorAll(
      ".section h2, .kicker, .hook-card, .trust-logo-card, .solution-card, .material-item, .process-step, .case-study-card, .faq-item, .split-text, .split-media, .quote-checklist, .contact-block, .contact-form, .hero-content > *"
    );
    targets.forEach(function (el) { el.setAttribute("data-reveal", ""); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e, i) {
        if (e.isIntersecting) {
          e.target.style.transitionDelay = Math.min(i * 50, 220) + "ms";
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -6% 0px" });
    targets.forEach(function (el) { io.observe(el); });
  }

  /* ---- Auto-load photos from /assets ----
     Drop a file named after the data-img value (e.g. assets/truhe-1.jpg)
     and it appears automatically — no HTML editing needed.
     Tries .jpg, then .webp, then .png. ------------------------------- */
  var EXT = [".jpg", ".webp", ".png"];
  var assetBase = window.location.pathname.indexOf("/en/") !== -1 ? "../assets/" : "assets/";
  function tryLoad(name, onFound) {
    var i = 0;
    (function next() {
      if (i >= EXT.length) return;
      var img = new Image();
      var src = assetBase + name + EXT[i++];
      img.onload = function () { onFound(src); };
      img.onerror = next;
      img.src = src;
    })();
  }

  function loadPhotos() {
    document.querySelectorAll("[data-img]").forEach(function (el) {
      if (el.closest("[hidden]")) return;
      tryLoad(el.dataset.img, function (src) {
        el.style.backgroundImage = "url('" + src + "')";
        el.style.backgroundSize = "cover";
        el.style.backgroundPosition = "center";
      });
    });

    /* Hero photo: assets/hero-case-fog.* */
    var heroMedia = document.querySelector(".hero-media");
    if (heroMedia) {
      tryLoad("hero-case-fog", function (src) {
        heroMedia.style.setProperty("--hero-photo", "url('" + src + "')");
        heroMedia.classList.add("has-photo");
      });
    }
  }

  /* Nach dem ersten Paint proben — der 404-Probe-Burst darf das Rendern nicht aufhalten. */
  if (document.readyState === "complete") loadPhotos();
  else window.addEventListener("load", loadPhotos);

  /* ---- Footer year ---- */
  var yearEl = document.querySelector("[data-year]");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
})();
