-- Migration: 001_initial_schema.sql
-- Sign Colour Matcher — Initial Database Schema

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- PROJECTS
-- A project = one customer job (e.g. "Acme Ltd Shopfront Signage")
-- ============================================================
CREATE TABLE IF NOT EXISTS projects (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name         TEXT NOT NULL DEFAULT 'Untitled Project',
  client_name  TEXT,                          -- optional customer name
  notes        TEXT,                          -- general project notes
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_projects_user_id ON projects(user_id);

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER projects_updated_at
  BEFORE UPDATE ON projects
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- PALETTE COLOURS
-- Each sampled colour within a project
-- ============================================================
CREATE TABLE IF NOT EXISTS palette_colours (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id      UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,

  -- Raw colour values
  hex             TEXT NOT NULL CHECK (hex ~ '^#[0-9A-Fa-f]{6}$'),
  r               SMALLINT NOT NULL CHECK (r BETWEEN 0 AND 255),
  g               SMALLINT NOT NULL CHECK (g BETWEEN 0 AND 255),
  b               SMALLINT NOT NULL CHECK (b BETWEEN 0 AND 255),

  -- Pre-computed CIE L*a*b* values (D65, sRGB)
  lab_l           REAL NOT NULL,
  lab_a           REAL NOT NULL,
  lab_b           REAL NOT NULL,

  -- Best Pantone Solid Coated match
  pantone_code    TEXT,                       -- e.g. "PMS 1655 C"
  pantone_name    TEXT,                       -- e.g. "Orange"
  pantone_hex     TEXT,                       -- matched colour's hex
  pantone_delta_e REAL,                       -- CIEDE2000 difference

  -- Best RAL Classic match
  ral_code        TEXT,                       -- e.g. "RAL 2004"
  ral_name        TEXT,                       -- e.g. "Pure Orange"
  ral_hex         TEXT,
  ral_delta_e     REAL,

  -- Process suitability flags (computed from delta_e values)
  spray_confidence    TEXT CHECK (spray_confidence IN ('excellent','good','acceptable','poor')),
  powder_confidence   TEXT CHECK (powder_confidence IN ('excellent','good','acceptable','poor','unavailable')),

  -- User metadata
  notes           TEXT,
  sort_order      INTEGER NOT NULL DEFAULT 0,

  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_palette_colours_project_id ON palette_colours(project_id);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE palette_colours ENABLE ROW LEVEL SECURITY;

-- Projects: users can only see/edit their own
CREATE POLICY "projects_user_isolation"
  ON projects
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Palette colours: access through project ownership
CREATE POLICY "palette_colours_via_project"
  ON palette_colours
  FOR ALL
  USING (
    project_id IN (
      SELECT id FROM projects WHERE user_id = auth.uid()
    )
  )
  WITH CHECK (
    project_id IN (
      SELECT id FROM projects WHERE user_id = auth.uid()
    )
  );

-- ============================================================
-- HELPER VIEW: full palette with project info
-- ============================================================
CREATE OR REPLACE VIEW palette_export AS
  SELECT
    p.name          AS project_name,
    p.client_name,
    pc.hex,
    pc.r, pc.g, pc.b,
    pc.pantone_code,
    pc.pantone_name,
    pc.pantone_delta_e,
    pc.ral_code,
    pc.ral_name,
    pc.ral_delta_e,
    pc.spray_confidence,
    pc.powder_confidence,
    pc.notes,
    pc.sort_order,
    pc.created_at
  FROM palette_colours pc
  JOIN projects p ON p.id = pc.project_id
  ORDER BY pc.sort_order ASC, pc.created_at ASC;
