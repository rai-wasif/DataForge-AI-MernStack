const express = require("express");
const { getDataset, listProjectDatasets, uploadDataset } = require("../controllers/dataset.controller");
const protect = require("../middleware/auth");
const upload = require("../middleware/upload");

const router = express.Router();

router.use(protect);
router.post("/upload/:projectId", upload.single("dataset"), uploadDataset);
router.get("/project/:projectId", listProjectDatasets);
router.get("/:id", getDataset);

module.exports = router;
