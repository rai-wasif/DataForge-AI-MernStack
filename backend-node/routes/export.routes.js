const express = require("express");
const { createExport, downloadExport } = require("../controllers/export.controller");
const protect = require("../middleware/auth");

const router = express.Router();

router.use(protect);
router.post("/:runId", createExport);
router.get("/download/:exportId", downloadExport);

module.exports = router;
