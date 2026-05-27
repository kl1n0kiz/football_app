import "dotenv/config";
import bcrypt from "bcryptjs";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const __dirname = dirname(fileURLToPath(import.meta.url));
const databaseUrl = process.env.DATABASE_URL || "postgres://localhost:5432/football_championship";
const adminUrl = databaseUrl.replace(/\/[^/]+$/, "/postgres");
const dbName = databaseUrl.split("/").pop()?.split("?")[0] || "football_championship";

async function ensureDatabase() {
  const client = new pg.Client({ connectionString: adminUrl });
  await client.connect();
  const exists = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [dbName]);
  if (exists.rowCount === 0) {
    await client.query(`CREATE DATABASE ${dbName}`);
  }
  await client.end();
}

async function main() {
  await ensureDatabase();
  const pool = new pg.Pool({ connectionString: databaseUrl });
  const schema = await readFile(join(__dirname, "schema.sql"), "utf8");
  const seed = await readFile(join(__dirname, "seed.sql"), "utf8");
  await pool.query(schema);

  const users = [
    ["admin", "admin123", "admin"],
    ["user", "user123", "user"],
    ["guest", "guest123", "guest"]
  ];
  for (const [username, password, role] of users) {
    const hash = await bcrypt.hash(password, 10);
    await pool.query(
      "INSERT INTO users (username, password_hash, role) VALUES ($1, $2, $3)",
      [username, hash, role]
    );
  }
  await pool.query(seed);
  await pool.end();
  console.log(`Database ${dbName} is ready`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
