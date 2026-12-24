CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL
);

CREATE TABLE IF NOT EXISTS municipalities (
  code text PRIMARY KEY,
  pref_code text NOT NULL,
  pref_name text NOT NULL,
  city_name text NOT NULL,
  geom geometry(MultiPolygon, 4326) NOT NULL
);
CREATE INDEX IF NOT EXISTS municipalities_geom_idx ON municipalities USING GIST (geom);
CREATE INDEX IF NOT EXISTS municipalities_geog_idx ON municipalities USING GIST ((geom::geography));

CREATE TABLE IF NOT EXISTS photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id),
  original_key text NOT NULL,
  filtered_key text NOT NULL,
  filter text NOT NULL,
  lat double precision,
  lng double precision,
  pref_code text,
  city_code text REFERENCES municipalities(code),
  taken_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS photos_city_idx ON photos (city_code, taken_at DESC);
CREATE INDEX IF NOT EXISTS photos_unlocated_idx ON photos (taken_at DESC) WHERE city_code IS NULL;

-- 動画（あれば）。表紙は original_key / filtered_key の画像を使う
ALTER TABLE photos ADD COLUMN IF NOT EXISTS video_key text;
ALTER TABLE photos ADD COLUMN IF NOT EXISTS duration_ms integer;
