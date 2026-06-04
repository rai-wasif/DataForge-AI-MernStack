const express = require("express");
const {
  createProject,
  deleteProject,
  getProject,
  listProjects,
  updateProject
} = require("../controllers/project.controller");
const protect = require("../middleware/auth");

const router = express.Router();

router.use(protect);
router.route("/").get(listProjects).post(createProject);
router.route("/:id").get(getProject).put(updateProject).delete(deleteProject);

module.exports = router;
