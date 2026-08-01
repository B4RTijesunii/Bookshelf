import "dotenv/config";
import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth.js";
import meRoutes from "./routes/me.js";
import shelvesRoutes from "./routes/shelves.js";
import libraryRoutes from "./routes/library.js";
import searchRoutes from "./routes/search.js";
import aiRoutes from "./routes/ai.js";
import goalsRoutes from "./routes/goals.js";
import statsRoutes from "./routes/stats.js";

const app = express();

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason);
});
process.on("uncaughtException", (err) => {
  console.error("Uncaught exception:", err);
});

app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => res.json({ ok: true }));

app.use("/api/auth", authRoutes);
app.use("/api/me", meRoutes);
app.use("/api/shelves", shelvesRoutes);
app.use("/api/library", libraryRoutes);
app.use("/api/search", searchRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/goals", goalsRoutes);
app.use("/api/stats", statsRoutes);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Bookshelf API running on http://localhost:${PORT}`);
});
