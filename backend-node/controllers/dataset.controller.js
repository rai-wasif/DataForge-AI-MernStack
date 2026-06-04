const path = require("path");
const Dataset = require("../models/Dataset");
const Project = require("../models/Project");
const asyncHandler = require("../utils/asyncHandler");
const httpError = require("../utils/httpError");
const { mlPost } = require("../services/ml.service");

const uploadDataset = asyncHandler(async (req, res) => {
  const { projectId } = req.params;
  const project = await Project.findOne({ _id: projectId, user: req.user._id });
  if (!project) throw httpError(404, "Project not found");
  if (!req.file) throw httpError(400, "CSV file is required");

  const absolutePath = path.resolve(req.file.path);
  let validation;

  try {
    validation = await mlPost("/ml/validate", { file_path: absolutePath });
  } catch (error) {
    validation = {
      rows: 0,
      columns: 0,
      schema: [],
      quality_score: null,
      quality_report: {
        warning: "ML service validation failed. The file is stored and can be validated when the ML service is running."
      },
      preview: []
    };
  }

  const dataset = await Dataset.create({
    user: req.user._id,
    project: project._id,
    originalName: req.file.originalname,
    storedName: req.file.filename,
    filePath: absolutePath,
    mimeType: req.file.mimetype,
    size: req.file.size,
    rows: validation.rows,
    columns: validation.columns,
    schema: validation.schema,
    qualityScore: validation.quality_score,
    qualityReport: validation.quality_report,
    preview: validation.preview,
    targetColumn: validation.suggested_target
  });

  project.status = "dataset-ready";
  project.lastDataset = dataset._id;
  await project.save();

  res.status(201).json({ dataset });
});

const listProjectDatasets = asyncHandler(async (req, res) => {
  const { projectId } = req.params;
  const project = await Project.exists({ _id: projectId, user: req.user._id });
  if (!project) throw httpError(404, "Project not found");

  const datasets = await Dataset.find({ project: projectId, user: req.user._id }).sort({ createdAt: -1 });
  res.json({ datasets });
});

const getDataset = asyncHandler(async (req, res) => {
  const dataset = await Dataset.findOne({ _id: req.params.id, user: req.user._id });
  if (!dataset) throw httpError(404, "Dataset not found");
  res.json({ dataset });
});

module.exports = {
  getDataset,
  listProjectDatasets,
  uploadDataset
};
