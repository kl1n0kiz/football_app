import { query } from "./db.js";

export async function audit(username, action, entity, entityId, details = {}) {
  await query(
    "INSERT INTO audit_logs (username, action, entity, entity_id, details) VALUES ($1, $2, $3, $4, $5)",
    [username || "system", action, entity, entityId || null, details]
  );
}
