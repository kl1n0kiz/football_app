import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../src/app.js";

const app = createApp();

async function token() {
  const res = await request(app)
    .post("/api/auth/login")
    .send({ username: "admin", password: "admin123" });
  return res.body.token;
}

test("double booking returns conflict", async () => {
  const auth = await token();
  await request(app)
    .post("/api/matches")
    .set("Authorization", `Bearer ${auth}`)
    .send({
      home_team_id: 1,
      away_team_id: 2,
      stadium_id: 1,
      match_date: "2026-06-01",
      home_score: "",
      away_score: ""
    })
    .expect(409);
});

test("match validation rejects the same home and away team", async () => {
  const auth = await token();
  const res = await request(app)
    .post("/api/matches")
    .set("Authorization", `Bearer ${auth}`)
    .send({
      home_team_id: 1,
      away_team_id: 1,
      stadium_id: 1,
      match_date: "2026-07-01",
      home_score: "",
      away_score: ""
    })
    .expect(400);

  assert.equal(res.body.message, "Ошибка валидации");
  assert.ok(res.body.details.fieldErrors.away_team_id);
});

test("stadium validation rejects too small capacity", async () => {
  const auth = await token();
  const res = await request(app)
    .post("/api/stadiums")
    .set("Authorization", `Bearer ${auth}`)
    .send({ name: "Мини-арена", city: "Москва", capacity: 500 })
    .expect(400);

  assert.equal(res.body.message, "Ошибка валидации");
});

test("goal difference report returns best and worst teams", async () => {
  const auth = await token();
  const res = await request(app)
    .get("/api/reports/goal-difference")
    .set("Authorization", `Bearer ${auth}`)
    .expect(200);

  assert.ok(res.body.best.name);
  assert.ok(res.body.worst.name);
  assert.ok(Array.isArray(res.body.table));
});
