const fs = require("fs");
const path = require("path");

const baseStorage = path.resolve(process.cwd(), process.env.STORAGE_PATH || "../storage");

function storagePath(...segments) {
  return path.join(baseStorage, ...segments);
}

function ensureStorage() {
  ["uploads", "models", "reports", "exports", "jobs"].forEach((dir) => {
    fs.mkdirSync(storagePath(dir), { recursive: true });
  });
}

function safeFilename(name) {
  const ext = path.extname(name).toLowerCase();
  const base = path.basename(name, ext).replace(/[^a-z0-9_-]+/gi, "-").replace(/-+/g, "-");
  return `${base.slice(0, 80) || "dataset"}-${Date.now()}${ext}`;
}

module.exports = {
  baseStorage,
  ensureStorage,
  safeFilename,
  storagePath
};
