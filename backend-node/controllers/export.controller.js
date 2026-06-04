const fs = require("fs");
const path = require("path");
const Export = require("../models/Export");
const Project = require("../models/Project");
const Run = require("../models/Run");
const asyncHandler = require("../utils/asyncHandler");
const httpError = require("../utils/httpError");
const { mlPost } = require("../services/ml.service");

const createExport = asyncHandler(async (req, res) => {
  const run = await Run.findOne({ _id: req.params.runId, user: req.user._id });
  if (!run) throw httpError(404, "Run not found");
  if (run.status !== "completed") throw httpError(400, "Only completed runs can be exported");

  const generated = await mlPost(`/ml/export/${run.mlRunId}`, {});
  const filename = path.basename(generated.zip_path);

  const exportDoc = await Export.create({
    user: req.user._id,
    project: run.project,
    run: run._id,
    runId: run.mlRunId,
    zipPath: generated.zip_path,
    filename,
    manifest: generated.manifest
  });

  run.exportPath = generated.zip_path;
  await run.save();
  await Project.findByIdAndUpdate(run.project, { $set: { status: "exported" } });

  res.status(201).json({
    export: exportDoc,
    downloadUrl: `/api/export/download/${exportDoc._id}`
  });
});

const downloadExport = asyncHandler(async (req, res) => {
  const exportDoc = await Export.findOne({ _id: req.params.exportId, user: req.user._id });
  if (!exportDoc) throw httpError(404, "Export not found");

  const resolved = path.resolve(exportDoc.zipPath);
  if (!fs.existsSync(resolved)) throw httpError(404, "Export file is missing on disk");

  res.download(resolved, exportDoc.filename || "dataforge-export.zip");
});

module.exports = {
  createExport,
  downloadExport
};
