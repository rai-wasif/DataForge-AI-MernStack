const express = require("express");
const { chat, getChat } = require("../controllers/chat.controller");
const protect = require("../middleware/auth");

const router = express.Router();

router.use(protect);
router.get("/:projectId", getChat);
router.post("/:projectId", chat);

module.exports = router;
