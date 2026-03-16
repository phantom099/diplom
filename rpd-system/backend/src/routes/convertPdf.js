// backend/src/routes/convertPdf.js
const express = require("express");
const router = express.Router();
const multer = require("multer");
const os = require("os");
const path = require("path");
const fs = require("fs/promises");
const { spawn } = require("child_process");

const upload = multer({ storage: multer.memoryStorage() });

function run(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"], ...opts });

    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (d) => (stdout += d.toString()));
    child.stderr.on("data", (d) => (stderr += d.toString()));

    child.on("error", (err) => reject(err));
    child.on("close", (code) => {
      if (code === 0) return resolve({ stdout, stderr });
      reject(new Error(`Command failed (${cmd}): code=${code}\n${stderr || stdout}`));
    });
  });
}

/**
 * POST /api/convert/pdf
 * multipart/form-data:
 *  - file: .docx
 *
 * Returns: application/pdf attachment
 */
router.post("/convert/pdf", upload.single("file"), async (req, res) => {
  if (!req.file || !req.file.buffer) {
    return res.status(400).json({ error: "No file uploaded. Expected field name: file" });
  }

  const tmpBase = await fs.mkdtemp(path.join(os.tmpdir(), "rpd-"));
  const inputPath = path.join(tmpBase, "input.docx");
  const outDir = tmpBase;

  try {
    await fs.writeFile(inputPath, req.file.buffer);

    // LibreOffice conversion (soffice)
    // Output name will be input.pdf in outDir
    await run("soffice", [
      "--headless",
      "--nologo",
      "--nofirststartwizard",
      "--convert-to",
      "pdf",
      "--outdir",
      outDir,
      inputPath,
    ]);

    const pdfPath = path.join(outDir, "input.pdf");

    // Read pdf and send as attachment
    const pdfBuffer = await fs.readFile(pdfPath);

    const outName = req.query.filename
      ? String(req.query.filename)
      : "rpd.pdf";

    const safeFileName = encodeURIComponent(outName);

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${safeFileName}`);
    res.send(pdfBuffer);
  } catch (e) {
    // Частая причина: soffice не установлен
    const msg = String(e?.message || e);
    return res.status(500).json({
      error: "PDF conversion failed",
      details: msg,
      hint:
        "Убедись, что LibreOffice установлен и команда 'soffice' доступна в PATH (например: sudo apt install libreoffice).",
    });
  } finally {
    // cleanup
    try {
      await fs.rm(tmpBase, { recursive: true, force: true });
    } catch {}
  }
});

module.exports = router;