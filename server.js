// LikhDenge backend: serves the frontend and extracts text from uploaded PDFs.
const express = require("express");
const multer = require("multer");
const path = require("path");
const pdfjs = require("pdfjs-dist/legacy/build/pdf.js");

const PORT = process.env.PORT || 3000;
const MAX_MB = Number(process.env.MAX_UPLOAD_MB || 25);

const app = express();
app.use(express.static("public"));
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_MB * 1024 * 1024, files: 1 } });

// Turn one page of pdf.js text items into paragraphs.
function pageToText(items) {
  const lines = [];
  let cur = "", lastY = null, lastH = 12;
  for (const it of items) {
    if (!it.str && !it.hasEOL) continue;
    const y = it.transform[5], h = Math.abs(it.transform[3]) || 12;
    if (lastY !== null && Math.abs(y - lastY) > h * 0.5) {
      lines.push({ t: cur.trim(), gap: lastY - y, h: lastH });
      cur = "";
    }
    cur += it.str; lastY = y; lastH = h;
  }
  if (cur.trim()) lines.push({ t: cur.trim(), gap: 0, h: lastH });

  let out = "";
  lines.forEach((l, i) => {
    out += l.t;
    if (i < lines.length - 1) {
      if (l.gap > l.h * 1.9) out += "\n\n";            // large gap = new paragraph
      else if (/[A-Za-z]-$/.test(l.t)) out = out.slice(0, -1); // rejoin hyphenated words
      else out += " ";
    }
  });
  return out.replace(/ {2,}/g, " ").trim();
}

async function extract(buffer) {
  const doc = await pdfjs.getDocument({
    data: new Uint8Array(buffer), useSystemFonts: true, isEvalSupported: false, disableFontFace: true,
  }).promise;
  const pages = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const content = await page.getTextContent();
    pages.push(pageToText(content.items));
    page.cleanup();
  }
  await doc.destroy();
  return pages;
}

app.get("/api/health", (req, res) => res.json({ ok: true, maxUploadMb: MAX_MB }));

app.post("/api/extract", upload.single("file"), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded. Send a PDF in the 'file' field." });
    if (req.file.buffer.slice(0, 5).toString() !== "%PDF-") return res.status(415).json({ error: "That file is not a valid PDF." });
    const pages = await extract(req.file.buffer);
    const text = pages.filter(Boolean).join("\n\n");
    if (!text) return res.status(422).json({ error: "No selectable text found. This PDF may be scanned images and needs OCR." });
    res.json({ pages: pages.length, chars: text.length, text });
  } catch (e) { next(e); }
});

app.use(express.static(path.join(__dirname, "public")));

app.use((err, req, res, next) => {
  if (err.code === "LIMIT_FILE_SIZE") return res.status(413).json({ error: `File is larger than ${MAX_MB} MB.` });
  console.error(err);
  res.status(500).json({ error: "Could not read that PDF." });
});

app.listen(PORT, () => console.log(`LikhDenge running at http://localhost:${PORT}`));
