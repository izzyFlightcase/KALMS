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

  /* ---- Clean in-page anchor scrolling (keeps shared URL free of #kontakt etc.) ---- */
  document.querySelectorAll('a[href^="#"]').forEach(function (link) {
    link.addEventListener("click", function (ev) {
      var href = link.getAttribute("href") || "";
      var id = href.slice(1);
      if (!id) return;
      var target = document.getElementById(id);
      if (!target) return;
      ev.preventDefault();
      if (id === "top") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      if (window.history && typeof window.history.replaceState === "function") {
        var cleanPath = window.location.pathname.replace(/\/index\.html$/, "/");
        window.history.replaceState(null, "", cleanPath + window.location.search);
      }
    });
  });

  /* ---- Standard-Cases carousel tabs + prev/next arrows ---- */
  document.querySelectorAll("[data-carousel]").forEach(function (car) {
    var tabs = car.querySelectorAll(".tab");
    var panels = car.querySelectorAll(".carousel-track");
    var prevBtn = car.querySelector("[data-car-prev]");
    var nextBtn = car.querySelector("[data-car-next]");

    var getActiveTrack = function () {
      return car.querySelector(".carousel-track.is-active");
    };

    var updateNav = function () {
      var track = getActiveTrack();
      if (!track || !prevBtn || !nextBtn) return;
      var maxScroll = track.scrollWidth - track.clientWidth;
      prevBtn.disabled = track.scrollLeft <= 2;
      nextBtn.disabled = maxScroll <= 2 || track.scrollLeft >= maxScroll - 2;
    };

    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        var key = tab.dataset.tab;
        tabs.forEach(function (t) {
          var active = t === tab;
          t.classList.toggle("is-active", active);
          t.setAttribute("aria-selected", String(active));
        });
        panels.forEach(function (p) {
          var isMatch = p.dataset.panel === key;
          p.classList.toggle("is-active", isMatch);
          if (isMatch) p.scrollLeft = 0;
        });
        updateNav();
      });
    });

    panels.forEach(function (p) {
      p.addEventListener("scroll", updateNav, { passive: true });
    });

    if (prevBtn) {
      prevBtn.addEventListener("click", function () {
        var track = getActiveTrack();
        if (track) track.scrollBy({ left: -Math.max(260, track.clientWidth * 0.85), behavior: "smooth" });
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        var track = getActiveTrack();
        if (track) track.scrollBy({ left: Math.max(260, track.clientWidth * 0.85), behavior: "smooth" });
      });
    }

    window.addEventListener("resize", updateNav, { passive: true });
    updateNav();
  });

  /* ---- Project inquiry form -> /api/contact (with Drag & Drop + mailto/copy fallback) ---- */
  var form = document.querySelector("[data-contact-form]");
  if (form) {
    var MAX_FILES = 5;
    var MAX_TOTAL_BYTES = 4 * 1024 * 1024;
    var ALLOWED_EXTS = [".jpg", ".jpeg", ".png", ".webp", ".pdf", ".step", ".stp", ".dxf", ".dwg", ".stl", ".zip"];
    var selectedFiles = [];

    var startedInput = form.querySelector('input[name="form_started"]');
    if (startedInput) startedInput.value = String(Date.now());

    var dropzone = form.querySelector("[data-dropzone]");
    var fileInput = form.querySelector("[data-file-input]");
    var fileListEl = form.querySelector("[data-file-list]");
    var fileMetaEl = form.querySelector("[data-file-meta]");
    var submitBtn = form.querySelector("[data-submit-btn]");
    var statusEl = form.querySelector("[data-form-status]");
    var fallbackEl = form.querySelector("[data-form-fallback]");

    var fmtBytes = function (b) {
      if (b < 1024) return b + " B";
      if (b < 1024 * 1024) return (b / 1024).toFixed(1) + " KB";
      return (b / (1024 * 1024)).toFixed(2) + " MB";
    };

    var getExt = function (name) {
      var idx = String(name || "").lastIndexOf(".");
      return idx >= 0 ? name.slice(idx).toLowerCase() : "";
    };

    var showStatus = function (type, text) {
      if (!statusEl) return;
      statusEl.hidden = !text;
      statusEl.textContent = text || "";
      statusEl.className = "form-status" + (type ? " is-" + type : "");
    };

    var renderFiles = function (notice) {
      if (!fileListEl || !fileMetaEl) return;
      fileListEl.innerHTML = "";
      var total = 0;
      selectedFiles.forEach(function (file, idx) {
        total += file.size;
        var li = document.createElement("li");
        li.className = "file-pill";

        var nameSpan = document.createElement("span");
        nameSpan.className = "file-pill-name";
        nameSpan.textContent = file.name;

        var sizeSpan = document.createElement("span");
        sizeSpan.className = "file-pill-size";
        sizeSpan.textContent = fmtBytes(file.size);

        var rmBtn = document.createElement("button");
        rmBtn.type = "button";
        rmBtn.className = "file-pill-remove";
        rmBtn.setAttribute("aria-label", file.name + " entfernen");
        rmBtn.textContent = "×";
        rmBtn.addEventListener("click", function () {
          selectedFiles.splice(idx, 1);
          renderFiles();
        });

        li.appendChild(nameSpan);
        li.appendChild(sizeSpan);
        li.appendChild(rmBtn);
        fileListEl.appendChild(li);
      });

      fileListEl.hidden = selectedFiles.length === 0;
      if (notice) {
        fileMetaEl.hidden = false;
        fileMetaEl.className = "file-meta is-warn";
        fileMetaEl.textContent = notice;
      } else if (selectedFiles.length > 0) {
        fileMetaEl.hidden = false;
        fileMetaEl.className = "file-meta";
        fileMetaEl.textContent = selectedFiles.length + " Datei" + (selectedFiles.length > 1 ? "en" : "") + " ausgewählt (" + fmtBytes(total) + " / 4 MB)";
      } else {
        fileMetaEl.hidden = true;
        fileMetaEl.textContent = "";
      }
    };

    var addFiles = function (incoming) {
      var warnings = [];
      var total = selectedFiles.reduce(function (sum, f) { return sum + f.size; }, 0);
      Array.prototype.slice.call(incoming || []).forEach(function (file) {
        if (!file || !file.name) return;
        if (selectedFiles.some(function (f) { return f.name === file.name && f.size === file.size; })) return;
        var ext = getExt(file.name);
        if (ALLOWED_EXTS.indexOf(ext) === -1) {
          warnings.push(file.name + ": Dateityp nicht unterstützt.");
          return;
        }
        if (selectedFiles.length >= MAX_FILES) {
          warnings.push("Maximal " + MAX_FILES + " Dateien pro Anfrage möglich.");
          return;
        }
        if (total + file.size > MAX_TOTAL_BYTES) {
          warnings.push(file.name + ": Überschreitet das 4-MB-Limit (größere CAD-Pakete gern direkt an i.tuzhaev@kalms.de).");
          return;
        }
        total += file.size;
        selectedFiles.push(file);
      });
      if (fileInput) fileInput.value = "";
      renderFiles(warnings.join(" "));
    };

    if (fileInput) {
      fileInput.addEventListener("change", function () {
        addFiles(fileInput.files);
      });
    }

    if (dropzone) {
      ["dragenter", "dragover"].forEach(function (evtName) {
        dropzone.addEventListener(evtName, function (e) {
          e.preventDefault();
          dropzone.classList.add("is-dragover");
        });
      });
      ["dragleave", "drop"].forEach(function (evtName) {
        dropzone.addEventListener(evtName, function (e) {
          e.preventDefault();
          dropzone.classList.remove("is-dragover");
        });
      });
      dropzone.addEventListener("drop", function (e) {
        if (e.dataTransfer && e.dataTransfer.files) {
          addFiles(e.dataTransfer.files);
        }
      });
    }

    var buildFallbackText = function (vals) {
      var subject = "Flightcase-Anfrage" + (vals.company ? " – " + vals.company : vals.name ? " – " + vals.name : "");
      var lines = [
        "Hallo KALMS-Team,",
        "",
        "ich möchte ein Flightcase anfragen:",
        "",
        vals.message || "(Beschreibung / Maße bitte ergänzen)",
        "",
        "--- Kontaktdaten ---",
        "Name: " + (vals.name || "–"),
        "Unternehmen: " + (vals.company || "–"),
        "E-Mail: " + (vals.email || "–"),
        "Telefon: " + (vals.phone || "–")
      ];
      if (selectedFiles.length > 0) {
        lines.push("", "Hinweis: Bitte folgende Datei(en) anhängen: " + selectedFiles.map(function (f) { return f.name; }).join(", "));
      }
      var body = lines.join("\n");
      var mailto = "mailto:i.tuzhaev@kalms.de?cc=t.schrickel@kalms.de&subject=" +
        encodeURIComponent(subject) +
        "&body=" + encodeURIComponent(body);
      return { subject: subject, body: body, mailto: mailto };
    };

    var showFallback = function (vals) {
      if (!fallbackEl) return;
      var fb = buildFallbackText(vals);
      fallbackEl.innerHTML = "";
      fallbackEl.hidden = false;

      var info = document.createElement("p");
      info.textContent = "Sie können Ihre ausgefüllte Anfrage direkt über Ihr E-Mail-Programm senden oder den Text für Webmail kopieren (Empfänger: i.tuzhaev@kalms.de):";

      var btns = document.createElement("div");
      btns.className = "fallback-actions";

      var mailLink = document.createElement("a");
      mailLink.className = "btn btn-ghost btn-sm";
      mailLink.href = fb.mailto;
      mailLink.textContent = "Im E-Mail-Programm öffnen";

      var copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "btn btn-ghost btn-sm";
      copyBtn.textContent = "Anfragetext kopieren";
      copyBtn.addEventListener("click", function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText("An: i.tuzhaev@kalms.de\nBetreff: " + fb.subject + "\n\n" + fb.body).then(function () {
            copyBtn.textContent = "Kopiert ✓";
          });
        }
      });

      btns.appendChild(mailLink);
      btns.appendChild(copyBtn);
      fallbackEl.appendChild(info);
      fallbackEl.appendChild(btns);
    };

    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      if (fallbackEl) { fallbackEl.hidden = true; fallbackEl.innerHTML = ""; }

      var vals = {
        name: ((form.querySelector('[name="name"]') || {}).value || "").trim(),
        company: ((form.querySelector('[name="company"]') || {}).value || "").trim(),
        email: ((form.querySelector('[name="email"]') || {}).value || "").trim(),
        phone: ((form.querySelector('[name="phone"]') || {}).value || "").trim(),
        message: ((form.querySelector('[name="message"]') || {}).value || "").trim(),
        website: ((form.querySelector('[name="website"]') || {}).value || "").trim(),
        form_started: (startedInput && startedInput.value) || ""
      };

      if (!vals.name || !vals.email || !vals.message) {
        showStatus("error", "Bitte füllen Sie Name, E-Mail und Projektbeschreibung aus.");
        return;
      }

      var fd = new FormData();
      fd.append("name", vals.name);
      fd.append("company", vals.company);
      fd.append("email", vals.email);
      fd.append("phone", vals.phone);
      fd.append("message", vals.message);
      fd.append("website", vals.website);
      fd.append("form_started", vals.form_started);
      selectedFiles.forEach(function (file) {
        fd.append("attachments", file, file.name);
      });

      var origBtnText = submitBtn ? submitBtn.textContent : "";
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Wird gesendet …";
      }
      showStatus("pending", "Ihre Anfrage wird übermittelt …");

      fetch("/api/contact", { method: "POST", body: fd })
        .then(function (resp) {
          return resp.json().catch(function () { return {}; }).then(function (data) {
            return { ok: resp.ok, status: resp.status, data: data };
          });
        })
        .then(function (result) {
          if (result.ok && result.data && result.data.ok) {
            showStatus("success", "Vielen Dank! Ihre Anfrage wurde erfolgreich an unser Team in Hannover übermittelt. Wir melden uns kurzfristig bei Ihnen.");
            form.reset();
            selectedFiles = [];
            renderFiles();
            if (startedInput) startedInput.value = String(Date.now());
          } else if (result.status === 400 || result.status === 413) {
            showStatus("error", (result.data && result.data.error) || "Bitte prüfen Sie Ihre Eingaben und Anhänge (max. 4 MB gesamt).");
          } else {
            showStatus("error", (result.data && result.data.error) || "Der direkte Versand war gerade nicht erreichbar.");
            showFallback(vals);
          }
        })
        .catch(function () {
          showStatus("error", "Verbindung zum Formular-Server fehlgeschlagen.");
          showFallback(vals);
        })
        .finally(function () {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = origBtnText || "Unverbindlich anfragen";
          }
        });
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

  /* ---- Gallery lightbox (Standard-Cases / Verschiedenes / Truhe / Rack / Archiv) ---- */
  var lightbox = document.getElementById("lightbox");
  if (lightbox) {
    var lbImg = lightbox.querySelector("[data-lb-img]");
    var lbCounter = lightbox.querySelector("[data-lb-counter]");
    var lbClose = lightbox.querySelector("[data-lb-close]");
    var lbPrev = lightbox.querySelector("[data-lb-prev]");
    var lbNext = lightbox.querySelector("[data-lb-next]");
    var lbItems = [];
    var lbIndex = 0;
    var lbTrigger = null;
    var touchStartX = 0;

    var renderLightbox = function () {
      if (!lbItems.length || !lbImg) return;
      var item = lbItems[lbIndex];
      lbImg.src = item.src;
      lbImg.alt = item.alt;
      if (lbCounter) lbCounter.textContent = (lbIndex + 1) + " / " + lbItems.length;
      var multi = lbItems.length > 1;
      if (lbPrev) lbPrev.hidden = !multi;
      if (lbNext) lbNext.hidden = !multi;
    };

    var openLightbox = function (items, index, triggerEl) {
      lbItems = items;
      lbIndex = index;
      lbTrigger = triggerEl || null;
      renderLightbox();
      lightbox.hidden = false;
      document.body.classList.add("lightbox-open");
      if (lbClose) lbClose.focus();
    };

    var closeLightbox = function () {
      if (lightbox.hidden) return;
      lightbox.hidden = true;
      document.body.classList.remove("lightbox-open");
      if (lbImg) lbImg.removeAttribute("src");
      if (lbTrigger && typeof lbTrigger.focus === "function") lbTrigger.focus();
    };

    var stepLightbox = function (delta) {
      if (lbItems.length < 2) return;
      lbIndex = (lbIndex + delta + lbItems.length) % lbItems.length;
      renderLightbox();
    };

    document.querySelectorAll(".carousel-track, [data-lightbox-group]").forEach(function (track) {
      var zoomCards = Array.prototype.slice.call(track.querySelectorAll(".case-card-zoom"));
      zoomCards.forEach(function (card, idx) {
        card.addEventListener("click", function () {
          var items = zoomCards.map(function (c) {
            var img = c.querySelector("img");
            return {
              src: img ? img.getAttribute("src") : "",
              alt: img ? img.getAttribute("alt") || "" : ""
            };
          }).filter(function (it) { return Boolean(it.src); });
          openLightbox(items, idx, card);
        });
      });
    });

    if (lbClose) lbClose.addEventListener("click", closeLightbox);
    if (lbPrev) lbPrev.addEventListener("click", function () { stepLightbox(-1); });
    if (lbNext) lbNext.addEventListener("click", function () { stepLightbox(1); });

    lightbox.addEventListener("click", function (ev) {
      if (ev.target === lightbox) closeLightbox();
    });

    lightbox.addEventListener("touchstart", function (ev) {
      if (ev.touches && ev.touches.length === 1) touchStartX = ev.touches[0].clientX;
    }, { passive: true });

    lightbox.addEventListener("touchend", function (ev) {
      if (!ev.changedTouches || ev.changedTouches.length !== 1) return;
      var dx = ev.changedTouches[0].clientX - touchStartX;
      if (Math.abs(dx) > 40) stepLightbox(dx < 0 ? 1 : -1);
    }, { passive: true });

    document.addEventListener("keydown", function (ev) {
      if (lightbox.hidden) return;
      if (ev.key === "Escape") closeLightbox();
      else if (ev.key === "ArrowLeft") stepLightbox(-1);
      else if (ev.key === "ArrowRight") stepLightbox(1);
    });
  }

  /* ---- Customer logo showcase (original color reveal + one-liner on hover/tap) ---- */
  document.querySelectorAll("[data-trust-showcase]").forEach(function (showcase) {
    var cards = Array.prototype.slice.call(showcase.querySelectorAll(".trust-logo-card"));
    var detail = showcase.querySelector("[data-trust-detail]");
    if (!cards.length || !detail) return;

    var defaultHintHtml = detail.innerHTML;
    var pinnedCard = null;
    var activeCard = null;

    var renderDetail = function (card) {
      activeCard = card || null;
      cards.forEach(function (c) {
        var isActive = c === activeCard;
        c.classList.toggle("is-active", isActive);
        c.setAttribute("aria-pressed", String(c === pinnedCard));
      });

      if (!activeCard) {
        detail.classList.remove("is-shown");
        detail.innerHTML = defaultHintHtml;
        return;
      }

      var tag = activeCard.dataset.tag || "";
      var name = activeCard.dataset.name || "";
      var desc = activeCard.dataset.desc || "";

      var wrap = document.createElement("div");
      wrap.className = "trust-detail-content";

      if (tag) {
        var tagEl = document.createElement("span");
        tagEl.className = "trust-detail-tag";
        tagEl.textContent = tag;
        wrap.appendChild(tagEl);
      }

      var textEl = document.createElement("span");
      textEl.className = "trust-detail-text";
      if (name) {
        var nameEl = document.createElement("strong");
        nameEl.className = "trust-detail-name";
        nameEl.textContent = name;
        textEl.appendChild(nameEl);
        textEl.appendChild(document.createTextNode(" – "));
      }
      textEl.appendChild(document.createTextNode(desc));
      wrap.appendChild(textEl);

      detail.innerHTML = "";
      detail.appendChild(wrap);
      detail.classList.add("is-shown");
    };

    cards.forEach(function (card) {
      card.addEventListener("pointerenter", function (ev) {
        if (ev.pointerType === "mouse") renderDetail(card);
      });
      card.addEventListener("focus", function () {
        renderDetail(card);
      });
      card.addEventListener("click", function () {
        if (pinnedCard === card) {
          pinnedCard = null;
          renderDetail(null);
          card.blur();
        } else {
          pinnedCard = card;
          renderDetail(card);
        }
      });
    });

    showcase.addEventListener("pointerleave", function (ev) {
      if (ev.pointerType === "mouse") renderDetail(pinnedCard);
    });

    showcase.addEventListener("focusout", function (ev) {
      if (!showcase.contains(ev.relatedTarget)) renderDetail(pinnedCard);
    });

    showcase.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") {
        pinnedCard = null;
        renderDetail(null);
      }
    });
  });

  /* ---- Interactive 3D Scroll-Explosion (Blender Cycles WebP sequence) ---- */
  document.querySelectorAll("[data-explode-section]").forEach(function (section) {
    var runway = section.querySelector("[data-explode-runway]");
    var stickyEl = section.querySelector(".explode-sticky");
    var canvas = section.querySelector("[data-explode-canvas]");
    var numEl = section.querySelector("[data-explode-num]");
    var titleEl = section.querySelector("[data-explode-title]");
    var descEl = section.querySelector("[data-explode-desc]");
    var barEl = section.querySelector("[data-explode-bar]");
    var pills = Array.prototype.slice.call(section.querySelectorAll("[data-explode-jump]"));

    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      if (numEl) numEl.textContent = "CAD-EXPLOSION";
      if (titleEl) titleEl.textContent = "9-mm-Flügeldeckel-Truhe im Detail";
      if (descEl) descEl.textContent = "Blindnieten, Alu-LocProfile, 9-mm-Birkenmultiplex mit schwarzer Gegenzugfolie und 100-mm-BlueWheels – profilvernietet im Metall.";
      return;
    }

    if (!runway || !canvas || !canvas.getContext) return;

    var ctx = canvas.getContext("2d");
    var totalFrames = Math.max(1, parseInt(section.dataset.frames || "74", 10));
    var basePath = section.dataset.base || "assets/explode/f";
    var ext = section.dataset.ext || ".webp";

    var stages = [
      {
        max: 0.08,
        num: "01 / 05",
        title: "Geschlossen & belastbar",
        desc: "9-mm-Flügeldeckel-Truhe auf 100-mm-BlueWheels – gebaut für den harten Profi-Alltag."
      },
      {
        max: 0.27,
        num: "02 / 05",
        title: "Nieten & Beschläge",
        desc: "Blindnieten, Kugelecken, Butterfly-Verschlüsse und versenkte Klappgriffe – profilvernietet im Metall statt im Holz."
      },
      {
        max: 0.60,
        num: "03 / 05",
        title: "Hauseigenes Alu-Profilsystem",
        desc: "Strangpress-Aluminiumprofile, Schließprofile und Eckwinkel greifen spielfrei ineinander – die tragende Struktur jedes KALMS-Cases."
      },
      {
        max: 0.86,
        num: "04 / 05",
        title: "9-mm-Birkenmultiplex & Rollen",
        desc: "Mehrlagiges Birkenmultiplex mit Schutzbeschichtung, schwarzer Gegenzugfolie innen und robusten 100-mm-BlueWheels."
      },
      {
        max: 1.01,
        num: "05 / 05",
        title: "Formschlüssig montiert",
        desc: "Jedes Bauteil bleibt dauerhaft austauschbar und reparierbar – konstruiert für jahrelangen Einsatz."
      }
    ];

    var images = new Array(totalFrames);
    var loaded = new Array(totalFrames);
    var currentTarget = 0;
    var drawnFrame = -1;
    var activeStageIdx = -1;
    var startedLoading = false;
    var rafPending = false;

    var pad3 = function (n) {
      return n < 10 ? "00" + n : n < 100 ? "0" + n : String(n);
    };

    var findNearestLoaded = function (idx) {
      if (loaded[idx]) return idx;
      for (var d = 1; d < totalFrames; d++) {
        if (idx - d >= 0 && loaded[idx - d]) return idx - d;
        if (idx + d < totalFrames && loaded[idx + d]) return idx + d;
      }
      return -1;
    };

    var drawFrame = function (idx, force) {
      if (!images[idx]) loadIndex(idx);
      var pick = findNearestLoaded(idx);
      if (pick < 0) return;
      if (!force && pick === drawnFrame) return;
      var img = images[pick];
      if (!img || !img.naturalWidth) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      drawnFrame = pick;
    };

    var loadIndex = function (idx) {
      if (images[idx]) return;
      var img = new Image();
      img.decoding = "async";
      img.onload = function () {
        loaded[idx] = true;
        if (idx === currentTarget || drawnFrame === -1 || Math.abs(idx - currentTarget) < Math.abs(drawnFrame - currentTarget)) {
          drawFrame(currentTarget, true);
        }
      };
      img.src = basePath + pad3(idx) + ext;
      images[idx] = img;
    };

    var preloadAll = function () {
      if (startedLoading) return;
      startedLoading = true;
      // Pass 1: every 4th frame for instant scrub responsiveness
      for (var i = 0; i < totalFrames; i += 4) loadIndex(i);
      loadIndex(totalFrames - 1);
      // Pass 2: fill all in-between frames cleanly
      var fill = function () {
        for (var j = 0; j < totalFrames; j++) loadIndex(j);
      };
      if (typeof window.requestIdleCallback === "function") {
        window.requestIdleCallback(fill, { timeout: 600 });
      } else {
        window.setTimeout(fill, 120);
      }
    };

    var updateHud = function (progress) {
      if (barEl) barEl.style.width = (progress * 100).toFixed(2) + "%";
      var sIdx = stages.length - 1;
      for (var i = 0; i < stages.length; i++) {
        if (progress <= stages[i].max) {
          sIdx = i;
          break;
        }
      }
      if (sIdx !== activeStageIdx) {
        activeStageIdx = sIdx;
        var st = stages[sIdx];
        if (numEl) numEl.textContent = st.num;
        if (titleEl) titleEl.textContent = st.title;
        if (descEl) descEl.textContent = st.desc;
        pills.forEach(function (p, idx) {
          var isAct = idx === sIdx;
          p.classList.toggle("is-active", isAct);
          p.setAttribute("aria-selected", String(isAct));
        });
      }
    };

    var getStickyMetrics = function () {
      var stickyTop = stickyEl ? (parseFloat(window.getComputedStyle(stickyEl).top) || 72) : 72;
      var stickyH = stickyEl ? stickyEl.offsetHeight : (window.innerHeight - stickyTop);
      var rect = runway.getBoundingClientRect();
      var scrollable = Math.max(1, rect.height - stickyH);
      return { stickyTop: stickyTop, rect: rect, scrollable: scrollable };
    };

    var onScrollUpdate = function () {
      rafPending = false;
      var m = getStickyMetrics();
      var progress = Math.min(1, Math.max(0, (m.stickyTop - m.rect.top) / m.scrollable));
      currentTarget = Math.min(totalFrames - 1, Math.round(progress * (totalFrames - 1)));
      drawFrame(currentTarget, false);
      updateHud(progress);
    };

    var requestUpdate = function () {
      if (rafPending) return;
      rafPending = true;
      window.requestAnimationFrame(onScrollUpdate);
    };

    // Always load frame 0 immediately so canvas is crisp before user arrives
    loadIndex(0);

    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            preloadAll();
            io.disconnect();
          }
        });
      }, { rootMargin: "1100px 0px" });
      io.observe(section);
    } else {
      preloadAll();
    }

    pills.forEach(function (pill) {
      pill.addEventListener("click", function () {
        preloadAll();
        var targetP = parseFloat(pill.dataset.explodeJump || "0");
        var m = getStickyMetrics();
        var docTop = window.scrollY + m.rect.top;
        var destY = Math.round(docTop - m.stickyTop + targetP * m.scrollable);
        window.scrollTo({ top: destY, behavior: "smooth" });
      });
    });

    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate, { passive: true });
    onScrollUpdate();
  });

  /* ---- Footer year ---- */
  var yearEl = document.querySelector("[data-year]");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
})();
