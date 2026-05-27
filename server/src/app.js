import cors from "cors";
import express from "express";
import morgan from "morgan";
import { login, authenticate, permit } from "./auth.js";
import { crudRouter } from "./crudRouter.js";
import { query } from "./db.js";
import { reportsRouter } from "./reports.js";
import { matchSchema, playerSchema, stadiumSchema, teamSchema } from "./validators.js";

export function createApp() {
  const app = express();
  app.use(cors({ origin: process.env.CORS_ORIGIN || "http://localhost:5173" }));
  app.use(express.json());
  app.use(morgan("dev"));

  app.get("/api/health", (_req, res) => res.json({ ok: true }));
  app.post("/api/auth/login", login);
  app.get("/api/auth/me", authenticate, (req, res) => res.json({ user: req.user }));

  app.use("/api/teams", authenticate, crudRouter("teams", teamSchema));
  app.use("/api/players", authenticate, crudRouter("players", playerSchema));
  app.use("/api/stadiums", authenticate, crudRouter("stadiums", stadiumSchema));
  app.use("/api/matches", authenticate, crudRouter("matches", matchSchema));
  app.use("/api/reports", authenticate, reportsRouter);

  app.get("/api/users", authenticate, permit("admin"), async (_req, res, next) => {
    try {
      const result = await query("SELECT id, username, role, created_at FROM users ORDER BY id");
      res.json(result.rows);
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/audit-logs", authenticate, permit("admin"), async (_req, res, next) => {
    try {
      const result = await query("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100");
      res.json(result.rows);
    } catch (error) {
      next(error);
    }
  });

  app.use((error, _req, res, _next) => {
    const message = error.message || "Ошибка сервера";
    const status = message.includes("Team already has a match") ? 409 : 500;
    res.status(status).json({ message });
  });

  return app;
}
