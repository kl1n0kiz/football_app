import { Router } from "express";
import { audit } from "./audit.js";
import { query } from "./db.js";
import { permit } from "./auth.js";
import { validate } from "./validators.js";

const tableConfig = {
  teams: {
    table: "teams",
    listSql: "SELECT * FROM teams ORDER BY last_season_place, name",
    fields: ["name", "city", "coach_name", "last_season_place"]
  },
  players: {
    table: "players",
    listSql: `SELECT p.*, t.name AS team_name
      FROM players p JOIN teams t ON t.id = p.team_id
      ORDER BY t.name, p.shirt_number`,
    fields: ["team_id", "full_name", "age", "shirt_number", "position"]
  },
  stadiums: {
    table: "stadiums",
    listSql: "SELECT * FROM stadiums ORDER BY city, name",
    fields: ["name", "city", "capacity"]
  },
  matches: {
    table: "matches",
    listSql: `SELECT m.*, ht.name AS home_team, at.name AS away_team, s.name AS stadium_name
      FROM matches m
      JOIN teams ht ON ht.id = m.home_team_id
      JOIN teams at ON at.id = m.away_team_id
      JOIN stadiums s ON s.id = m.stadium_id
      ORDER BY m.match_date, ht.name`,
    fields: ["home_team_id", "away_team_id", "stadium_id", "match_date", "home_score", "away_score"]
  }
};

function placeholders(fields, offset = 1) {
  return fields.map((_, index) => `$${index + offset}`).join(", ");
}

function assignments(fields) {
  return fields.map((field, index) => `${field} = $${index + 1}`).join(", ");
}

export function crudRouter(entity, schema) {
  const config = tableConfig[entity];
  const router = Router();

  router.get("/", async (_req, res, next) => {
    try {
      const result = await query(config.listSql);
      res.json(result.rows);
    } catch (error) {
      next(error);
    }
  });

  router.post("/", permit("admin", "user"), validate(schema), async (req, res, next) => {
    try {
      const values = config.fields.map((field) => req.body[field]);
      const result = await query(
        `INSERT INTO ${config.table} (${config.fields.join(", ")}) VALUES (${placeholders(config.fields)}) RETURNING *`,
        values
      );
      await audit(req.user.username, "create", entity, result.rows[0].id, req.body);
      res.status(201).json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  });

  router.put("/:id", permit("admin", "user"), validate(schema), async (req, res, next) => {
    try {
      const values = config.fields.map((field) => req.body[field]);
      const result = await query(
        `UPDATE ${config.table} SET ${assignments(config.fields)} WHERE id = $${config.fields.length + 1} RETURNING *`,
        [...values, req.params.id]
      );
      if (!result.rows[0]) return res.status(404).json({ message: "Запись не найдена" });
      await audit(req.user.username, "update", entity, result.rows[0].id, req.body);
      res.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  });

  router.delete("/:id", permit("admin", "user"), async (req, res, next) => {
    try {
      const result = await query(`DELETE FROM ${config.table} WHERE id = $1 RETURNING id`, [req.params.id]);
      if (!result.rows[0]) return res.status(404).json({ message: "Запись не найдена" });
      await audit(req.user.username, "delete", entity, result.rows[0].id);
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  return router;
}
