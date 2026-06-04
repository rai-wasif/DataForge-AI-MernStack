const mongoose = require("mongoose");

const projectSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100
    },
    description: {
      type: String,
      trim: true,
      maxlength: 800,
      default: ""
    },
    status: {
      type: String,
      enum: ["draft", "dataset-ready", "trained", "exported"],
      default: "draft"
    },
    lastDataset: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Dataset"
    },
    lastRun: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Run"
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Project", projectSchema);
