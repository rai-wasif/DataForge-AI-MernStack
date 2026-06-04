const mongoose = require("mongoose");

const datasetSchema = new mongoose.Schema(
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
    originalName: {
      type: String,
      required: true
    },
    storedName: {
      type: String,
      required: true
    },
    filePath: {
      type: String,
      required: true
    },
    mimeType: String,
    size: Number,
    rows: Number,
    columns: Number,
    targetColumn: String,
    schema: [
      {
        name: String,
        dtype: String,
        role: String,
        missing: Number,
        unique: Number,
        sampleValues: [mongoose.Schema.Types.Mixed]
      }
    ],
    qualityScore: Number,
    qualityReport: mongoose.Schema.Types.Mixed,
    preview: [mongoose.Schema.Types.Mixed],
    edaSummary: mongoose.Schema.Types.Mixed
  },
  { timestamps: true }
);

module.exports = mongoose.model("Dataset", datasetSchema);
