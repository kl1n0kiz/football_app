import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "../src/app.js";

const app = createApp();

test("login returns jwt token for admin", async () => {
  const res = await request(app)
    .post("/api/auth/login")
    .send({ username: "admin", password: "admin123" })
    .expect(200);
  assert.equal(res.body.user.role, "admin");
  assert.ok(res.body.token);
});

test("login rejects invalid password", async () => {
  const res = await request(app)
    .post("/api/auth/login")
    .send({ username: "admin", password: "wrong-password" })
    .expect(401);

  assert.equal(res.body.message, "Неверный логин или пароль");
});

test("protected route requires authorization", async () => {
  const res = await request(app)
    .get("/api/teams")
    .expect(401);

  assert.equal(res.body.message, "Необходима авторизация");
});

test("guest cannot create team", async () => {
  const login = await request(app)
    .post("/api/auth/login")
    .send({ username: "guest", password: "guest123" })
    .expect(200);

  await request(app)
    .post("/api/teams")
    .set("Authorization", `Bearer ${login.body.token}`)
    .send({ name: "Тест", city: "Москва", coach_name: "Тренер", last_season_place: 10 })
    .expect(403);
});

test("guest cannot view users list", async () => {
  const login = await request(app)
    .post("/api/auth/login")
    .send({ username: "guest", password: "guest123" })
    .expect(200);

  await request(app)
    .get("/api/users")
    .set("Authorization", `Bearer ${login.body.token}`)
    .expect(403);
});
