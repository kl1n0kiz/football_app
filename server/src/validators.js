import { z } from "zod";

export const teamSchema = z.object({
  name: z.string().min(2),
  city: z.string().min(2),
  coach_name: z.string().min(2),
  last_season_place: z.coerce.number().int().positive()
});

export const playerSchema = z.object({
  team_id: z.coerce.number().int().positive(),
  full_name: z.string().min(2),
  age: z.coerce.number().int().min(16).max(45),
  shirt_number: z.coerce.number().int().min(1).max(99),
  position: z.string().min(2)
});

export const stadiumSchema = z.object({
  name: z.string().min(2),
  city: z.string().min(2),
  capacity: z.coerce.number().int().min(1001)
});

export const matchSchema = z.object({
  home_team_id: z.coerce.number().int().positive(),
  away_team_id: z.coerce.number().int().positive(),
  stadium_id: z.coerce.number().int().positive(),
  match_date: z.string().min(10).max(10),
  home_score: z.union([z.coerce.number().int().min(0), z.literal(""), z.null()]).optional(),
  away_score: z.union([z.coerce.number().int().min(0), z.literal(""), z.null()]).optional()
}).refine((value) => value.home_team_id !== value.away_team_id, {
  message: "Домашняя и гостевая команды должны отличаться",
  path: ["away_team_id"]
}).transform((value) => ({
  ...value,
  home_score: value.home_score === "" ? null : value.home_score ?? null,
  away_score: value.away_score === "" ? null : value.away_score ?? null
}));

export function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ message: "Ошибка валидации", details: result.error.flatten() });
    }
    req.body = result.data;
    next();
  };
}
