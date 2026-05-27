import "dotenv/config";
import pg from "pg";

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL || "postgres://localhost:5432/football_championship"
});

export async function query(sql, params = []) {
  const result = await pool.query(sql, params);
  return result;
}
