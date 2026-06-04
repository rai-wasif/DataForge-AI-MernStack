const mongoose = require("mongoose");

const runSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      index: true
    },
    dataset: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Dataset",
      required: true
    },
    mlRunId: {
      type: String,
      required: true,
      unique: true
    },
    jobId: {
      type: String,
      index: true
    },
    status: {
      type: String,
      enum: ["queued", "running", "completed", "failed"],
      default: "queued"
    },
    taskType: String,
    targetColumn: String,
    selectedColumns: [String],
    modelsRequested: [String],
    bestModel: mongoose.Schema.Types.Mixed,
    modelResults: [mongoose.Schema.Types.Mixed],
    metrics: mongoose.Schema.Types.Mixed,
    diagnosis: [mongoose.Schema.Types.Mixed],
    featureImportance: [mongoose.Schema.Types.Mixed],
    confusionMatrix: mongoose.Schema.Types.Mixed,
    residuals: [mongoose.Schema.Types.Mixed],
    shapSummary: mongoose.Schema.Types.Mixed,
    logs: [String],
    artifactPaths: mongoose.Schema.Types.Mixed,
    exportPath: String,
    error: String
  },
  { timestamps: true }
);

module.exports = mongoose.model("Run", runSchema);
