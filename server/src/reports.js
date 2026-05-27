import { Router } from "express";
import { query } from "./db.js";

export const reportsRouter = Router();

reportsRouter.get("/team-matches/:teamId", async (req, res, next) => {
  try {
    const result = await query(
      `SELECT m.match_date, ht.name AS home_team, at.name AS away_team,
        CASE WHEN m.home_team_id = $1 THEN at.name ELSE ht.name END AS opponent,
        CONCAT(COALESCE(m.home_score::text, '-'), ':', COALESCE(m.away_score::text, '-')) AS score
       FROM matches m
       JOIN teams ht ON ht.id = m.home_team_id
       JOIN teams at ON at.id = m.away_team_id
       WHERE m.home_team_id = $1 OR m.away_team_id = $1
       ORDER BY m.match_date`,
      [req.params.teamId]
    );
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
});

reportsRouter.get("/stadium-players", async (req, res, next) => {
  try {
    const { stadiumId, date } = req.query;
    const result = await query(
      `SELECT p.shirt_number, p.full_name, t.name AS team_name
       FROM matches m
       JOIN players p ON p.team_id IN (m.home_team_id, m.away_team_id)
       JOIN teams t ON t.id = p.team_id
       WHERE m.stadium_id = $1 AND m.match_date = $2
       ORDER BY t.name, p.shirt_number`,
      [stadiumId, date]
    );
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
});

reportsRouter.get("/ticket-price", async (req, res, next) => {
  try {
    const { homeTeamId, awayTeamId, stadiumId } = req.query;
    const result = await query(
      `SELECT calculate_ticket_price(ht.last_season_place, at.last_season_place, s.capacity) AS ticket_price
       FROM teams ht, teams at, stadiums s
       WHERE ht.id = $1 AND at.id = $2 AND s.id = $3`,
      [homeTeamId, awayTeamId, stadiumId]
    );
    res.json(result.rows[0] || {});
  } catch (error) {
    next(error);
  }
});

reportsRouter.get("/goal-difference", async (_req, res, next) => {
  try {
    const result = await query(
      `WITH stats AS (
        SELECT t.id, t.name,
          COALESCE(SUM(CASE WHEN m.home_team_id = t.id THEN m.home_score ELSE m.away_score END), 0) AS goals_for,
          COALESCE(SUM(CASE WHEN m.home_team_id = t.id THEN m.away_score ELSE m.home_score END), 0) AS goals_against
        FROM teams t
        LEFT JOIN matches m ON t.id IN (m.home_team_id, m.away_team_id)
          AND m.home_score IS NOT NULL AND m.away_score IS NOT NULL
        GROUP BY t.id, t.name
      )
      SELECT *, goals_for - goals_against AS difference
      FROM stats
      ORDER BY difference DESC`
    );
    res.json({ best: result.rows[0], worst: result.rows[result.rows.length - 1], table: result.rows });
  } catch (error) {
    next(error);
  }
});

reportsRouter.get("/prize-teams", async (_req, res, next) => {
  try {
    const result = await query("SELECT * FROM teams WHERE last_season_place <= 3 ORDER BY last_season_place");
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
});

reportsRouter.get("/stadium-schedule", async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT s.name AS stadium_name, m.match_date, ht.name AS home_team, at.name AS away_team,
        CONCAT(COALESCE(m.home_score::text, '-'), ':', COALESCE(m.away_score::text, '-')) AS score
       FROM matches m
       JOIN stadiums s ON s.id = m.stadium_id
       JOIN teams ht ON ht.id = m.home_team_id
       JOIN teams at ON at.id = m.away_team_id
       ORDER BY s.name, m.match_date`
    );
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
});
