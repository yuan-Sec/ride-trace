CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  openid TEXT NOT NULL UNIQUE,
  nickname VARCHAR(80) NOT NULL DEFAULT '骑友',
  avatar_url TEXT NOT NULL DEFAULT '',
  bio VARCHAR(500) NOT NULL DEFAULT '',
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  bike VARCHAR(120) NOT NULL DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS routes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(80) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  cover_images JSONB NOT NULL DEFAULT '[]'::jsonb,
  start_point JSONB NOT NULL,
  end_point JSONB NOT NULL,
  start_location GEOGRAPHY(POINT, 4326) NOT NULL,
  waypoints JSONB NOT NULL DEFAULT '[]'::jsonb,
  path JSONB NOT NULL DEFAULT '[]'::jsonb,
  distance_km NUMERIC(10, 2) NOT NULL DEFAULT 0,
  difficulty VARCHAR(20) NOT NULL CHECK (difficulty IN ('新手', '进阶', '高级')),
  best_seasons JSONB NOT NULL DEFAULT '[]'::jsonb,
  road_condition VARCHAR(500) NOT NULL DEFAULT '',
  scenic_spots JSONB NOT NULL DEFAULT '[]'::jsonb,
  rating NUMERIC(3, 2) NOT NULL DEFAULT 0,
  rating_count INTEGER NOT NULL DEFAULT 0 CHECK (rating_count >= 0),
  checkin_count INTEGER NOT NULL DEFAULT 0 CHECK (checkin_count >= 0),
  favorite_count INTEGER NOT NULL DEFAULT 0 CHECK (favorite_count >= 0),
  view_count INTEGER NOT NULL DEFAULT 0 CHECK (view_count >= 0),
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(20) NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'pending', 'published', 'hidden')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS checkins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id UUID NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  images JSONB NOT NULL DEFAULT '[]'::jsonb,
  content VARCHAR(1000) NOT NULL DEFAULT '',
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  ride_date DATE NOT NULL,
  companions SMALLINT NOT NULL DEFAULT 1 CHECK (companions BETWEEN 1 AND 100),
  weather VARCHAR(20) NOT NULL DEFAULT '',
  like_count INTEGER NOT NULL DEFAULT 0 CHECK (like_count >= 0),
  status VARCHAR(20) NOT NULL DEFAULT 'published' CHECK (status IN ('pending', 'published', 'hidden')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS favorites (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  route_id UUID NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, route_id)
);

CREATE TABLE IF NOT EXISTS blocked_users (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, blocked_user_id),
  CHECK (user_id <> blocked_user_id)
);

CREATE TABLE IF NOT EXISTS reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  target_type VARCHAR(20) NOT NULL CHECK (target_type IN ('route', 'checkin', 'user')),
  target_id UUID NOT NULL,
  reason VARCHAR(100) NOT NULL,
  detail VARCHAR(1000) NOT NULL DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewing', 'resolved', 'rejected')),
  handled_by UUID REFERENCES users(id) ON DELETE SET NULL,
  handled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  content VARCHAR(2000) NOT NULL,
  client VARCHAR(30) NOT NULL DEFAULT 'weapp',
  client_version VARCHAR(30) NOT NULL DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'processing', 'resolved', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS routes_start_location_gix ON routes USING GIST (start_location);
CREATE INDEX IF NOT EXISTS routes_created_at_idx ON routes (created_at DESC);
CREATE INDEX IF NOT EXISTS routes_hot_idx ON routes (checkin_count DESC, favorite_count DESC);
CREATE INDEX IF NOT EXISTS routes_title_trgm_idx ON routes USING GIN (title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS routes_description_trgm_idx ON routes USING GIN (description gin_trgm_ops);
CREATE INDEX IF NOT EXISTS routes_user_idx ON routes (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS checkins_route_idx ON checkins (route_id, created_at DESC);
CREATE INDEX IF NOT EXISTS checkins_user_idx ON checkins (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS favorites_user_idx ON favorites (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS reports_status_idx ON reports (status, created_at ASC);

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS users_set_updated_at ON users;
CREATE TRIGGER users_set_updated_at BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS routes_set_updated_at ON routes;
CREATE TRIGGER routes_set_updated_at BEFORE UPDATE ON routes
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS checkins_set_updated_at ON checkins;
CREATE TRIGGER checkins_set_updated_at BEFORE UPDATE ON checkins
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
