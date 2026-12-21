"use strict";

const path = require("path");
const Busboy = require("busboy");
const nodemailer = require("nodemailer");

const MAX_FILES = 5;
const MAX_TOTAL_BYTES = 4 * 1024 * 1024; // 4 MB total (safely below Vercel's 4.5 MB payload cap)
const MAX_FIELD_LEN = 8000;
const ALLOWED_EXTS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".pdf",
  ".step",
  ".stp",
  ".dxf",
  ".dwg",
  ".stl",
  ".zip",
]);

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeFilename(name) {
  const base = path.basename(String(name || "anhang"));
  const cleaned = base.replace(/[^\w.\-()+ ]/g, "_").trim();
  return cleaned.slice(0, 120) || "anhang";
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || "").trim());
}

function parseMultipart(req) {
  return new Promise((resolve, reject) => {
    const contentType = req.headers["content-type"] || "";
    if (!contentType.toLowerCase().includes("multipart/form-data")) {
      const err = new Error("UNSUPPORTED_CONTENT_TYPE");
      err.status = 400;
      return reject(err);
    }

    const fields = {};
    const files = [];
    let totalBytes = 0;
    let fileCount = 0;
    let limitError = null;

    const bb = Busboy({
      headers: req.headers,
      limits: {
        fields: 20,
        fieldSize: MAX_FIELD_LEN,
        files: MAX_FILES + 1,
        fileSize: MAX_TOTAL_BYTES,
      },
    });

    bb.on("field", (name, val) => {
      if (typeof fields[name] === "undefined") {
        fields[name] = String(val || "").slice(0, MAX_FIELD_LEN);
      }
    });

    bb.on("file", (fieldname, fileStream, info) => {
      const origName = (info && info.filename) || "";
      const mimeType = (info && info.mimeType) || "application/octet-stream";

      if (!origName) {
        fileStream.resume();
        return;
      }

      fileCount += 1;
      if (fileCount > MAX_FILES) {
        limitError = Object.assign(
          new Error(`Maximal ${MAX_FILES} Dateien pro Anfrage möglich.`),
          { status: 400, code: "TOO_MANY_FILES" }
        );
        fileStream.resume();
        return;
      }

      const safeName = sanitizeFilename(origName);
      const ext = path.extname(safeName).toLowerCase();
      if (!ALLOWED_EXTS.has(ext)) {
        limitError = Object.assign(
          new Error(`Dateityp "${ext || "unbekannt"}" wird nicht unterstützt.`),
          { status: 400, code: "INVALID_FILE_TYPE" }
        );
        fileStream.resume();
        return;
      }

      const chunks = [];
      fileStream.on("data", (chunk) => {
        totalBytes += chunk.length;
        if (totalBytes > MAX_TOTAL_BYTES) {
          limitError = Object.assign(
            new Error("Anhänge überschreiten das Limit von 4 MB gesamt."),
            { status: 413, code: "PAYLOAD_TOO_LARGE" }
          );
          fileStream.resume();
          return;
        }
        chunks.push(chunk);
      });

      fileStream.on("limit", () => {
        limitError = Object.assign(
          new Error("Einzeldatei überschreitet das Limit von 4 MB."),
          { status: 413, code: "PAYLOAD_TOO_LARGE" }
        );
      });

      fileStream.on("end", () => {
        if (!limitError && chunks.length > 0) {
          files.push({
            filename: safeName,
            content: Buffer.concat(chunks),
            contentType: mimeType,
          });
        }
      });
    });

    bb.on("error", (err) => {
      err.status = 400;
      reject(err);
    });

    bb.on("finish", () => {
      if (limitError) return reject(limitError);
      resolve({ fields, files, totalBytes });
    });

    req.pipe(bb);
  });
}

function cleanHeaderText(str) {
  return String(str || "").replace(/[\r\n]+/g, " ").trim();
}

function buildMailPayload(fields, files) {
  const name = cleanHeaderText(fields.name);
  const company = cleanHeaderText(fields.company);
  const email = cleanHeaderText(fields.email);
  const phone = cleanHeaderText(fields.phone);
  const message = String(fields.message || "").trim();

  const subjectSuffix = company || name;
  const subject = `Flightcase-Anfrage – ${subjectSuffix}`;

  const attachmentListText =
    files.length > 0
      ? files.map((f) => `- ${f.filename} (${formatBytes(f.content.length)})`).join("\n")
      : "Keine Anhänge";

  const text = [
    "Neue Projektanfrage über das KALMS-Kontaktformular",
    "==================================================",
    "",
    `Name:        ${name}`,
    `Unternehmen: ${company || "–"}`,
    `E-Mail:      ${email}`,
    `Telefon:     ${phone || "–"}`,
    "",
    "Projektbeschreibung:",
    "--------------------------------------------------",
    message,
    "--------------------------------------------------",
    "",
    "Anhänge:",
    attachmentListText,
    "",
    "(Direkt auf diese E-Mail antworten, um den Kunden zu erreichen.)",
  ].join("\n");

  const attachmentHtml =
    files.length > 0
      ? `<ul style="margin:6px 0 0;padding-left:18px;">${files
          .map(
            (f) =>
              `<li>${escapeHtml(f.filename)} <span style="color:#6b7280;">(${formatBytes(
                f.content.length
              )})</span></li>`
          )
          .join("")}</ul>`
      : `<p style="margin:6px 0 0;color:#6b7280;">Keine Anhänge</p>`;

  const html = `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:640px;color:#111827;line-height:1.55;">
    <h2 style="margin:0 0 16px;padding-bottom:10px;border-bottom:2px solid #5a8fb5;font-size:18px;">
      Neue Flightcase-Anfrage über die Webseite
    </h2>
    <table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:14px;">
      <tr><td style="padding:6px 12px 6px 0;color:#6b7280;width:130px;"><strong>Name</strong></td><td style="padding:6px 0;">${escapeHtml(name)}</td></tr>
      <tr><td style="padding:6px 12px 6px 0;color:#6b7280;"><strong>Unternehmen</strong></td><td style="padding:6px 0;">${escapeHtml(company || "–")}</td></tr>
      <tr><td style="padding:6px 12px 6px 0;color:#6b7280;"><strong>E-Mail</strong></td><td style="padding:6px 0;"><a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a></td></tr>
      <tr><td style="padding:6px 12px 6px 0;color:#6b7280;"><strong>Telefon</strong></td><td style="padding:6px 0;">${escapeHtml(phone || "–")}</td></tr>
    </table>
    <div style="background:#f3f4f6;border-left:3px solid #5a8fb5;padding:14px 16px;border-radius:4px;margin-bottom:18px;">
      <strong style="display:block;margin-bottom:6px;font-size:13px;color:#374151;">Projektbeschreibung</strong>
      <div style="white-space:pre-wrap;font-size:14px;">${escapeHtml(message)}</div>
    </div>
    <div style="font-size:13px;">
      <strong>Anhänge (${files.length}):</strong>
      ${attachmentHtml}
    </div>
    <p style="margin-top:22px;font-size:12px;color:#6b7280;">
      Tipp: Klicken Sie einfach auf „Antworten“ — Reply-To ist direkt auf ${escapeHtml(email)} gesetzt.
    </p>
  </div>`;

  return { subject, text, html, replyTo: { name, address: email } };
}

function createTransport(env) {
  const host = (env.SMTP_HOST || "smtp.office365.com").trim();
  const port = Number(env.SMTP_PORT || 587);
  const user = (env.SMTP_USER || "").trim();
  const pass = env.SMTP_PASS || "";

  if (!user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port === 587,
    auth: { user, pass },
    tls: { minVersion: "TLSv1.2" },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
}

async function handler(req, res, deps = {}) {
  const env = deps.env || process.env;
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "GET") {
    const host = (env.SMTP_HOST || "smtp.office365.com").trim();
    const port = Number(env.SMTP_PORT || 587);
    const configured = Boolean((env.SMTP_USER || "").trim() && env.SMTP_PASS);
    return res.status(200).json({ ok: true, configured, host, port });
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ ok: false, code: "METHOD_NOT_ALLOWED", error: "Nur POST erlaubt." });
  }

  let parsed;
  try {
    parsed = await parseMultipart(req);
  } catch (err) {
    const status = err.status || 400;
    return res.status(status).json({
      ok: false,
      code: err.code || "BAD_REQUEST",
      error: err.message || "Ungültige Formulardaten.",
    });
  }

  const { fields, files } = parsed;

  // Honeypot spam trap: bots fill hidden "website" field -> pretend success silently
  if (String(fields.website || "").trim() !== "") {
    return res.status(200).json({ ok: true });
  }

  // Timing trap: reject instant bot submits (< 1.2s) silently
  const startedAt = Number(fields.form_started || 0);
  if (startedAt > 0 && Date.now() - startedAt < 1200) {
    return res.status(200).json({ ok: true });
  }

  const name = String(fields.name || "").trim();
  const email = String(fields.email || "").trim();
  const message = String(fields.message || "").trim();

  if (!name || !email || !message) {
    return res.status(400).json({
      ok: false,
      code: "MISSING_FIELDS",
      error: "Bitte füllen Sie Name, E-Mail und Projektbeschreibung aus.",
    });
  }

  if (!isValidEmail(email)) {
    return res.status(400).json({
      ok: false,
      code: "INVALID_EMAIL",
      error: "Bitte geben Sie eine gültige E-Mail-Adresse an.",
    });
  }

  const transporter = deps.transporter || createTransport(env);
  if (!transporter) {
    return res.status(503).json({
      ok: false,
      code: "NOT_CONFIGURED",
      error: "Der direkte Mailversand ist noch nicht aktiviert.",
    });
  }

  const fromRaw = (env.SMTP_FROM || env.SMTP_USER || "anfrage@kalms.de").trim();
  const fromHeader = fromRaw.includes("<") ? fromRaw : `KALMS Website <${fromRaw}>`;
  const toAddr = (env.CONTACT_TO || "i.tuzhaev@kalms.de").trim();
  const ccAddr = (env.CONTACT_CC || "t.schrickel@kalms.de").trim();
  const payload = buildMailPayload(fields, files);

  const mailOptions = {
    from: fromHeader,
    to: toAddr,
    ...(ccAddr ? { cc: ccAddr } : {}),
    replyTo: payload.replyTo,
    subject: payload.subject,
    text: payload.text,
    html: payload.html,
    attachments: files.map((f) => ({
      filename: f.filename,
      content: f.content,
      contentType: f.contentType,
    })),
  };

  try {
    await transporter.sendMail(mailOptions);
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("[KALMS /api/contact] SMTP send error:", {
      code: err && err.code,
      responseCode: err && err.responseCode,
      message: err && err.message,
    });
    return res.status(502).json({
      ok: false,
      code: "SMTP_FAILED",
      error: "Die Anfrage konnte gerade nicht direkt übermittelt werden.",
    });
  }
}

module.exports = handler;
module.exports.config = {
  api: {
    bodyParser: false,
  },
};
module.exports._internals = {
  buildMailPayload,
  sanitizeFilename,
  isValidEmail,
  ALLOWED_EXTS,
  MAX_FILES,
  MAX_TOTAL_BYTES,
};
