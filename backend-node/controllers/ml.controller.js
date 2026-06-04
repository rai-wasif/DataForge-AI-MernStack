const Dataset = require("../models/Dataset");
const Project = require("../models/Project");
const Run = require("../models/Run");
const asyncHandler = require("../utils/asyncHandler");
const httpError = require("../utils/httpError");
const { mlGet, mlPost } = require("../services/ml.service");

async function getOwnedDataset(userId, datasetId) {
  const dataset = await Dataset.findOne({ _id: datasetId, user: userId });
  if (!dataset) throw httpError(404, "Dataset not found");
  return dataset;
}

function normalizeRunPayload(userId, result, fallback = {}) {
  return {
    user: userId,
    project: fallback.project || result.project_id,
    dataset: fallback.dataset || result.dataset_id,
    mlRunId: result.run_id,
    jobId: result.job_id || fallback.jobId,
    status: result.status || "completed",
    taskType: result.task_type,
    targetColumn: result.target_column,
    selectedColumns: result.selected_columns,
    modelsRequested: result.models_requested,
    bestModel: result.best_model,
    modelResults: result.model_results,
    metrics: result.metrics,
    diagnosis: result.diagnosis,
    featureImportance: result.feature_importance,
    confusionMatrix: result.confusion_matrix,
    residuals: result.residuals,
    shapSummary: result.shap_summary,
    logs: result.logs,
    artifactPaths: result.artifact_paths,
    error: result.error
  };
}

const generateEda = asyncHandler(async (req, res) => {
  const dataset = await getOwnedDataset(req.user._id, req.params.datasetId);
  const eda = await mlPost("/ml/eda", {
    file_path: dataset.filePath,
    target_column: req.body.target_column || dataset.targetColumn
  });

  const updatedDataset = await Dataset.findByIdAndUpdate(
    dataset._id,
    {
      $set: {
        edaSummary: eda,
        qualityScore: eda.quality_score,
        qualityReport: eda.quality_report,
        targetColumn: req.body.target_column || dataset.targetColumn
      }
    },
    { new: true }
  );

  res.json({ eda, dataset: updatedDataset });
});

const startTraining = asyncHandler(async (req, res) => {
  const dataset = await getOwnedDataset(req.user._id, req.body.dataset_id);
  const project = await Project.findOne({ _id: dataset.project, user: req.user._id });
  if (!project) throw httpError(404, "Project not found");

  const payload = {
    project_id: project._id.toString(),
    dataset_id: dataset._id.toString(),
    file_path: dataset.filePath,
    target_column: req.body.target_column || dataset.targetColumn,
    problem_type: req.body.problem_type,
    models: req.body.models || [],
    selected_columns: req.body.selected_columns || []
  };

  if (!payload.target_column) throw httpError(400, "Target column is required");

  const started = await mlPost("/ml/train", payload);
  await Run.findOneAndUpdate(
    { mlRunId: started.run_id },
    {
      $set: {
        user: req.user._id,
        project: project._id,
        dataset: dataset._id,
        mlRunId: started.run_id,
        jobId: started.job_id,
        status: "running",
        targetColumn: payload.target_column,
        taskType: payload.problem_type,
        selectedColumns: payload.selected_columns,
        modelsRequested: payload.models,
        logs: started.logs || []
      }
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  res.status(202).json(started);
});

const getStatus = asyncHandler(async (req, res) => {
  const status = await mlGet(`/ml/status/${req.params.jobId}`);

  if (status.run_id) {
    const existing = await Run.findOne({ mlRunId: status.run_id, user: req.user._id });
    if (existing) {
      if (status.result) {
        const normalized = normalizeRunPayload(req.user._id, status.result, {
          project: existing.project,
          dataset: existing.dataset,
          jobId: status.job_id
        });
        const run = await Run.findOneAndUpdate({ _id: existing._id }, { $set: normalized }, { new: true });
        await Project.findByIdAndUpdate(run.project, {
          $set: {
            status: "trained",
            lastRun: run._id
          }
        });
        req.app.get("io").to(`project:${run.project}`).emit("training-status", { jobId: req.params.jobId, status: "completed" });
      } else {
        existing.status = status.status;
        existing.logs = status.logs || existing.logs;
        if (status.error) existing.error = status.error;
        await existing.save();
      }
    }
  }

  res.json(status);
});

const listRuns = asyncHandler(async (req, res) => {
  const project = await Project.exists({ _id: req.params.projectId, user: req.user._id });
  if (!project) throw httpError(404, "Project not found");
  const runs = await Run.find({ project: req.params.projectId, user: req.user._id }).sort({ createdAt: -1 });
  res.json({ runs });
});

const getRun = asyncHandler(async (req, res) => {
  const run = await Run.findOne({ _id: req.params.runId, user: req.user._id });
  if (!run) throw httpError(404, "Run not found");
  res.json({ run });
});

const explainRun = asyncHandler(async (req, res) => {
  const run = await Run.findOne({ _id: req.params.runId, user: req.user._id });
  if (!run) throw httpError(404, "Run not found");
  const explanation = await mlGet(`/ml/explain/${run.mlRunId}`);
  run.shapSummary = explanation.shap_summary;
  run.featureImportance = explanation.feature_importance || run.featureImportance;
  await run.save();
  res.json({ explanation, run });
});

const predict = asyncHandler(async (req, res) => {
  const run = await Run.findOne({ _id: req.body.run_id, user: req.user._id });
  if (!run) throw httpError(404, "Run not found");
  const prediction = await mlPost("/ml/predict", {
    run_id: run.mlRunId,
    payload: req.body.payload
  });
  res.json(prediction);
});

module.exports = {
  explainRun,
  generateEda,
  getRun,
  getStatus,
  listRuns,
  predict,
  startTraining
};
