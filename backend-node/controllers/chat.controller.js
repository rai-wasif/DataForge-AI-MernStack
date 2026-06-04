const ChatSession = require("../models/ChatSession");
const Dataset = require("../models/Dataset");
const Project = require("../models/Project");
const Run = require("../models/Run");
const asyncHandler = require("../utils/asyncHandler");
const httpError = require("../utils/httpError");
const { askAnalyst } = require("../services/groq.service");

async function buildContext(userId, projectId) {
  const project = await Project.findOne({ _id: projectId, user: userId });
  if (!project) throw httpError(404, "Project not found");

  const dataset = await Dataset.findOne({ project: projectId, user: userId }).sort({ createdAt: -1 });
  const latestRun = await Run.findOne({ project: projectId, user: userId, status: "completed" }).sort({ createdAt: -1 });
  const runs = await Run.find({ project: projectId, user: userId }).sort({ createdAt: -1 }).limit(5);

  return {
    project: {
      id: project._id,
      name: project.name,
      description: project.description,
      status: project.status
    },
    dataset: dataset
      ? {
          id: dataset._id,
          name: dataset.originalName,
          rows: dataset.rows,
          columns: dataset.columns,
          targetColumn: dataset.targetColumn,
          qualityScore: dataset.qualityScore,
          qualityReport: dataset.qualityReport,
          schema: dataset.schema,
          edaHighlights: dataset.edaSummary?.highlights
        }
      : null,
    latestRun: latestRun
      ? {
          id: latestRun._id,
          runId: latestRun.mlRunId,
          taskType: latestRun.taskType,
          targetColumn: latestRun.targetColumn,
          bestModel: latestRun.bestModel,
          metrics: latestRun.metrics,
          diagnosis: latestRun.diagnosis,
          featureImportance: latestRun.featureImportance,
          shapSummary: latestRun.shapSummary
        }
      : null,
    recentRuns: runs.map((run) => ({
      runId: run.mlRunId,
      status: run.status,
      bestModel: run.bestModel,
      createdAt: run.createdAt
    }))
  };
}

const chat = asyncHandler(async (req, res) => {
  const { message } = req.body;
  if (!message) throw httpError(400, "Message is required");

  const context = await buildContext(req.user._id, req.params.projectId);
  const answer = await askAnalyst({ context, question: message });

  const session = await ChatSession.findOneAndUpdate(
    { user: req.user._id, project: req.params.projectId },
    {
      $push: {
        messages: [
          { role: "user", content: message },
          { role: "assistant", content: answer }
        ]
      },
      $set: { contextSnapshot: context }
    },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );

  res.json({ answer, session });
});

const getChat = asyncHandler(async (req, res) => {
  const project = await Project.exists({ _id: req.params.projectId, user: req.user._id });
  if (!project) throw httpError(404, "Project not found");
  const session = await ChatSession.findOne({ user: req.user._id, project: req.params.projectId });
  res.json({ session });
});

module.exports = {
  chat,
  getChat
};
