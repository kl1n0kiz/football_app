DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS matches;
DROP TABLE IF EXISTS players;
DROP TABLE IF EXISTS stadiums;
DROP TABLE IF EXISTS teams;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(40) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'user', 'guest')),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE teams (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  city VARCHAR(80) NOT NULL,
  coach_name VARCHAR(120) NOT NULL,
  last_season_place INTEGER NOT NULL CHECK (last_season_place > 0)
);

CREATE TABLE players (
  id SERIAL PRIMARY KEY,
  team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  full_name VARCHAR(120) NOT NULL,
  age INTEGER NOT NULL CHECK (age BETWEEN 16 AND 45),
  shirt_number INTEGER NOT NULL CHECK (shirt_number BETWEEN 1 AND 99),
  position VARCHAR(50) NOT NULL,
  UNIQUE (team_id, shirt_number)
);

CREATE TABLE stadiums (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL UNIQUE,
  city VARCHAR(80) NOT NULL,
  capacity INTEGER NOT NULL CHECK (capacity > 1000)
);

CREATE TABLE matches (
  id SERIAL PRIMARY KEY,
  home_team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE RESTRICT,
  away_team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE RESTRICT,
  stadium_id INTEGER NOT NULL REFERENCES stadiums(id) ON DELETE RESTRICT,
  match_date DATE NOT NULL,
  home_score INTEGER CHECK (home_score >= 0),
  away_score INTEGER CHECK (away_score >= 0),
  ticket_price NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (ticket_price >= 0),
  CHECK (home_team_id <> away_team_id)
);

CREATE TABLE audit_logs (
  id SERIAL PRIMARY KEY,
  username VARCHAR(40) NOT NULL,
  action VARCHAR(80) NOT NULL,
  entity VARCHAR(40) NOT NULL,
  entity_id INTEGER,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE OR REPLACE FUNCTION calculate_ticket_price(
  home_place INTEGER,
  away_place INTEGER,
  stadium_capacity INTEGER
) RETURNS NUMERIC AS $$
DECLARE
  base_price NUMERIC := 500;
  place_factor NUMERIC := 1;
  capacity_factor NUMERIC := 1;
BEGIN
  IF home_place <= 3 OR away_place <= 3 THEN
    place_factor := 1.8;
  ELSIF home_place >= 14 OR away_place >= 14 THEN
    place_factor := 0.8;
  ELSE
    place_factor := 1.2;
  END IF;

  IF stadium_capacity >= 60000 THEN
    capacity_factor := 1.5;
  ELSIF stadium_capacity >= 40000 THEN
    capacity_factor := 1.2;
  ELSE
    capacity_factor := 1;
  END IF;

  RETURN ROUND(base_price * place_factor * capacity_factor, 2);
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION set_match_ticket_price()
RETURNS TRIGGER AS $$
DECLARE
  home_place INTEGER;
  away_place INTEGER;
  capacity_value INTEGER;
BEGIN
  SELECT last_season_place INTO home_place FROM teams WHERE id = NEW.home_team_id;
  SELECT last_season_place INTO away_place FROM teams WHERE id = NEW.away_team_id;
  SELECT capacity INTO capacity_value FROM stadiums WHERE id = NEW.stadium_id;
  NEW.ticket_price := calculate_ticket_price(home_place, away_place, capacity_value);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION prevent_team_double_booking()
RETURNS TRIGGER AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM matches
    WHERE match_date = NEW.match_date
      AND id <> COALESCE(NEW.id, -1)
      AND (
        home_team_id IN (NEW.home_team_id, NEW.away_team_id)
        OR away_team_id IN (NEW.home_team_id, NEW.away_team_id)
      )
  ) THEN
    RAISE EXCEPTION 'Team already has a match on this date';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_matches_ticket_price
BEFORE INSERT OR UPDATE OF home_team_id, away_team_id, stadium_id
ON matches
FOR EACH ROW EXECUTE FUNCTION set_match_ticket_price();

CREATE TRIGGER trg_matches_double_booking
BEFORE INSERT OR UPDATE OF home_team_id, away_team_id, match_date
ON matches
FOR EACH ROW EXECUTE FUNCTION prevent_team_double_booking();
