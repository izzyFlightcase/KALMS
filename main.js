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

  /* ---- Footer year ---- */
  var yearEl = document.querySelector("[data-year]");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
})();
