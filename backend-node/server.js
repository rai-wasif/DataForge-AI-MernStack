require("dotenv").config();

const http = require("http");
const path = require("path");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const express = require("express");
const helmet = require("helmet");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");
const { Server } = require("socket.io");

const connectDB = require("./config/db");
const authRoutes = require("./routes/auth.routes");
const projectRoutes = require("./routes/project.routes");
const datasetRoutes = require("./routes/dataset.routes");
const mlRoutes = require("./routes/ml.routes");
const exportRoutes = require("./routes/export.routes");
const chatRoutes = require("./routes/chat.routes");
const { ensureStorage } = require("./utils/storage");

const app = express();
const server = http.createServer(app);
const port = process.env.PORT || 5000;
const clientUrl = process.env.CLIENT_URL || "http://localhost:3000";

ensureStorage();

const io = new Server(server, {
  cors: {
    origin: clientUrl,
    credentials: true
  }
});

app.set("io", io);
app.use(helmet());
app.use(cors({ origin: clientUrl, credentials: true }));
app.use(cookieParser());
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev"));
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 500,
    standardHeaders: true,
    legacyHeaders: false
  })
);

io.on("connection", (socket) => {
  socket.on("join-project", (projectId) => {
    if (projectId) socket.join(`project:${projectId}`);
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    service: "dataforge-node-gateway",
    mlService: process.env.FASTAPI_URL || "http://localhost:8000"
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/datasets", datasetRoutes);
app.use("/api/ml", mlRoutes);
app.use("/api/export", exportRoutes);
app.use("/api/chat", chatRoutes);
app.use("/storage/exports", express.static(path.resolve(process.env.STORAGE_PATH || "../storage", "exports")));

app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

app.use((err, req, res, next) => {
  const status = err.status || 500;
  const message = status === 500 ? "Internal server error" : err.message;
  if (status === 500) console.error(err);
  res.status(status).json({ message, details: err.details });
});

connectDB()
  .then(() => {
    server.listen(port, () => {
      console.log(`DataForge Node gateway listening on port ${port}`);
    });
  })
  .catch((error) => {
    console.error("Failed to start backend:", error);
    process.exit(1);
  });
