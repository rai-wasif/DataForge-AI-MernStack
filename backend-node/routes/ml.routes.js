const express = require("express");
const {
  explainRun,
  generateEda,
  getRun,
  getStatus,
  listRuns,
  predict,
  startTraining
} = require("../controllers/ml.controller");
const protect = require("../middleware/auth");

const router = express.Router();

router.use(protect);
router.post("/eda/:datasetId", generateEda);
router.post("/train", startTraining);
router.get("/status/:jobId", getStatus);
router.get("/runs/project/:projectId", listRuns);
router.get("/runs/:runId", getRun);
router.get("/explain/:runId", explainRun);
router.post("/predict", predict);

module.exports = router;
