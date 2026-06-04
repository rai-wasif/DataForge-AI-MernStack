const multer = require("multer");
const httpError = require("../utils/httpError");
const { safeFilename, storagePath } = require("../utils/storage");

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, storagePath("uploads"));
  },
  filename: (req, file, cb) => {
    cb(null, safeFilename(file.originalname));
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 50 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    if (!file.originalname.toLowerCase().endsWith(".csv")) {
      return cb(httpError(400, "Only CSV files are supported in this build"));
    }
    cb(null, true);
  }
});

module.exports = upload;
