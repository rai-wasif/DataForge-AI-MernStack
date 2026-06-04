const mongoose = require("mongoose");

const exportSchema = new mongoose.Schema(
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
    run: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Run",
      required: true
    },
    runId: String,
    zipPath: String,
    filename: String,
    manifest: mongoose.Schema.Types.Mixed
  },
  { timestamps: true }
);

module.exports = mongoose.model("Export", exportSchema);
