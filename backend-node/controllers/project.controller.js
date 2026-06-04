const Project = require("../models/Project");
const Dataset = require("../models/Dataset");
const Run = require("../models/Run");
const asyncHandler = require("../utils/asyncHandler");
const httpError = require("../utils/httpError");

const listProjects = asyncHandler(async (req, res) => {
  const projects = await Project.find({ user: req.user._id })
    .sort({ updatedAt: -1 })
    .populate("lastDataset")
    .populate("lastRun");
  res.json({ projects });
});

const createProject = asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  if (!name) throw httpError(400, "Project name is required");
  const project = await Project.create({ user: req.user._id, name, description });
  res.status(201).json({ project });
});

const getProject = asyncHandler(async (req, res) => {
  const project = await Project.findOne({ _id: req.params.id, user: req.user._id })
    .populate("lastDataset")
    .populate("lastRun");
  if (!project) throw httpError(404, "Project not found");

  const datasets = await Dataset.find({ project: project._id, user: req.user._id }).sort({ createdAt: -1 }).limit(5);
  const runs = await Run.find({ project: project._id, user: req.user._id }).sort({ createdAt: -1 }).limit(5);
  res.json({ project, datasets, runs });
});

const updateProject = asyncHandler(async (req, res) => {
  const project = await Project.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { $set: { name: req.body.name, description: req.body.description } },
    { new: true, runValidators: true }
  );
  if (!project) throw httpError(404, "Project not found");
  res.json({ project });
});

const deleteProject = asyncHandler(async (req, res) => {
  const project = await Project.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!project) throw httpError(404, "Project not found");
  await Dataset.deleteMany({ project: project._id, user: req.user._id });
  await Run.deleteMany({ project: project._id, user: req.user._id });
  res.json({ message: "Project deleted" });
});

module.exports = {
  createProject,
  deleteProject,
  getProject,
  listProjects,
  updateProject
};
