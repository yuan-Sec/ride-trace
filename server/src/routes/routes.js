const express = require('express');
const { z } = require('zod');
const asyncHandler = require('../middleware/async-handler');
const { success } = require('../utils/response');
const { notFound, AppError } = require('../errors');
const { routeBody } = require('../validation');
const { serializeRoute } = require('../utils/route-serializer');
const { gcj02ToWgs84 } = require('../utils/coordinates');

const listQuery = z.object({
  type: z.enum(['hot', 'latest', 'featured', 'nearby']).default('hot'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
  keyword: z.string().trim().max(80).default(''),
  difficulty: z.enum(['新手', '进阶', '高级', '']).default(''),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  radius_km: z.coerce.number().positive().max(500).default(100)
});

const idParams = z.object({ id: z.string().uuid() });
const checkinQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10)
});

function pageData(rows, page, pageSize, mapRow = value => value) {
  const total = rows.length ? Number(rows[0].total_count) : 0;
  return {
    list: rows.map(row => {
      const copy = { ...row };
      delete copy.total_count;
      return mapRow(copy);
    }),
    total,
    page,
    pageSize,
    hasMore: page * pageSize < total
  };
}

function serializeCheckin(row) {
  return {
    _id: row.id,
    route_id: row.route_id,
    route_title: row.route_title,
    route_cover: row.route_cover || [],
    images: row.images || [],
    content: row.content || '',
    rating: Number(row.rating),
    ride_date: row.ride_date,
    companions: Number(row.companions),
    weather: row.weather || '',
    like_count: Number(row.like_count || 0),
    user: row.checkin_user_id ? {
      id: row.checkin_user_id,
      nickname: row.checkin_user_nickname || '骑友',
      avatar: row.checkin_user_avatar || ''
    } : undefined,
    created_at: row.created_at
  };
}

module.exports = function createRoutesRouter({ pool, auth }) {
  const router = express.Router();

  router.get('/', auth.optionalAuth, asyncHandler(async (req, res) => {
    const query = listQuery.parse(req.query);
    if (query.type === 'nearby' && (query.latitude === undefined || query.longitude === undefined)) {
      throw new AppError(400, 'LOCATION_REQUIRED', '查看附近路线需要定位信息');
    }

    const params = [req.user ? req.user.id : null];
    const filters = ["r.status = 'published'"];
    if (req.user) {
      filters.push(`NOT EXISTS (
        SELECT 1 FROM blocked_users b
        WHERE b.user_id = $1 AND b.blocked_user_id = r.user_id
      )`);
    }
    if (query.keyword) {
      params.push(`%${query.keyword}%`);
      filters.push(`(r.title ILIKE $${params.length} OR r.description ILIKE $${params.length}
        OR r.start_point->>'name' ILIKE $${params.length} OR r.end_point->>'name' ILIKE $${params.length})`);
    }
    if (query.difficulty) {
      params.push(query.difficulty);
      filters.push(`r.difficulty = $${params.length}`);
    }

    let distanceSelect = 'NULL::double precision AS distance_from_user_m';
    let orderBy = 'r.checkin_count DESC, r.favorite_count DESC, r.created_at DESC';
    if (query.type === 'latest') orderBy = 'r.created_at DESC';
    if (query.type === 'featured') {
      filters.push('r.is_featured = TRUE');
      orderBy = 'r.updated_at DESC';
    }
    if (query.type === 'nearby') {
      const point = gcj02ToWgs84(query.latitude, query.longitude);
      params.push(point.lng, point.lat, query.radius_km * 1000);
      const lngIndex = params.length - 2;
      const latIndex = params.length - 1;
      const radiusIndex = params.length;
      const geography = `ST_SetSRID(ST_MakePoint($${lngIndex}, $${latIndex}), 4326)::geography`;
      filters.push(`ST_DWithin(r.start_location, ${geography}, $${radiusIndex})`);
      distanceSelect = `ST_Distance(r.start_location, ${geography}) AS distance_from_user_m`;
      orderBy = 'distance_from_user_m ASC, r.created_at DESC';
    }

    params.push(query.pageSize, (query.page - 1) * query.pageSize);
    const limitIndex = params.length - 1;
    const offsetIndex = params.length;
    const result = await pool.query(
      `SELECT r.*, u.id AS creator_id, u.nickname AS creator_nickname, u.avatar_url AS creator_avatar,
        EXISTS(SELECT 1 FROM favorites f WHERE f.user_id = $1 AND f.route_id = r.id) AS is_favorited,
        ${distanceSelect}, COUNT(*) OVER() AS total_count
       FROM routes r JOIN users u ON u.id = r.user_id
       WHERE ${filters.join(' AND ')}
       ORDER BY ${orderBy} LIMIT $${limitIndex} OFFSET $${offsetIndex}`,
      params
    );
    return success(res, pageData(result.rows, query.page, query.pageSize, serializeRoute));
  }));

  router.post('/', auth.authenticate, asyncHandler(async (req, res) => {
    const body = routeBody.parse(req.body);
    const startWgs84 = gcj02ToWgs84(body.start_point.lat, body.start_point.lng);
    const result = await pool.query(
      `INSERT INTO routes (
        user_id, title, description, cover_images, start_point, end_point, start_location,
        waypoints, path, distance_km, difficulty, best_seasons, road_condition, scenic_spots
       ) VALUES (
        $1, $2, $3, $4::jsonb, $5::jsonb, $6::jsonb,
        ST_SetSRID(ST_MakePoint($7, $8), 4326)::geography,
        $9::jsonb, $10::jsonb, $11, $12, $13::jsonb, $14, $15::jsonb
       ) RETURNING id`,
      [
        req.user.id, body.title, body.description, JSON.stringify(body.cover_images),
        JSON.stringify(body.start_point), JSON.stringify(body.end_point), startWgs84.lng, startWgs84.lat,
        JSON.stringify(body.waypoints), JSON.stringify(body.path), body.distance, body.difficulty,
        JSON.stringify(body.best_seasons), body.road_condition, JSON.stringify(body.scenic_spots)
      ]
    );
    return success(res, { route_id: result.rows[0].id }, '路线发布成功', 201);
  }));

  router.get('/:id/checkins', auth.optionalAuth, asyncHandler(async (req, res) => {
    const { id } = idParams.parse(req.params);
    const { page, pageSize } = checkinQuery.parse(req.query);
    const route = await pool.query("SELECT title FROM routes WHERE id = $1 AND status = 'published'", [id]);
    if (!route.rowCount) throw notFound('路线不存在');
    const result = await pool.query(
      `SELECT c.*, u.id AS checkin_user_id, u.nickname AS checkin_user_nickname,
        u.avatar_url AS checkin_user_avatar, r.title AS route_title, r.cover_images AS route_cover,
        COUNT(*) OVER() AS total_count
       FROM checkins c JOIN users u ON u.id = c.user_id JOIN routes r ON r.id = c.route_id
       WHERE c.route_id = $1 AND c.status = 'published'
         AND ($4::uuid IS NULL OR NOT EXISTS (
           SELECT 1 FROM blocked_users b WHERE b.user_id = $4 AND b.blocked_user_id = c.user_id
         ))
       ORDER BY c.created_at DESC LIMIT $2 OFFSET $3`,
      [id, pageSize, (page - 1) * pageSize, req.user ? req.user.id : null]
    );
    const data = pageData(result.rows, page, pageSize, serializeCheckin);
    data.route = { id, title: route.rows[0].title };
    return success(res, data);
  }));

  router.get('/:id', auth.optionalAuth, asyncHandler(async (req, res) => {
    const { id } = idParams.parse(req.params);
    await pool.query("UPDATE routes SET view_count = view_count + 1 WHERE id = $1 AND status = 'published'", [id]);
    const routeResult = await pool.query(
      `SELECT r.*, u.id AS creator_id, u.nickname AS creator_nickname, u.avatar_url AS creator_avatar,
        EXISTS(SELECT 1 FROM favorites f WHERE f.user_id = $2 AND f.route_id = r.id) AS is_favorited
       FROM routes r JOIN users u ON u.id = r.user_id
       WHERE r.id = $1 AND r.status = 'published'`,
      [id, req.user ? req.user.id : null]
    );
    if (!routeResult.rowCount) throw notFound('路线不存在');
    const checkins = await pool.query(
      `SELECT c.*, u.id AS checkin_user_id, u.nickname AS checkin_user_nickname,
        u.avatar_url AS checkin_user_avatar
       FROM checkins c JOIN users u ON u.id = c.user_id
       WHERE c.route_id = $1 AND c.status = 'published'
         AND ($2::uuid IS NULL OR NOT EXISTS (
           SELECT 1 FROM blocked_users b WHERE b.user_id = $2 AND b.blocked_user_id = c.user_id
         ))
       ORDER BY c.created_at DESC LIMIT 3`,
      [id, req.user ? req.user.id : null]
    );
    return success(res, {
      ...serializeRoute(routeResult.rows[0]),
      recent_checkins: checkins.rows.map(serializeCheckin)
    });
  }));

  return router;
};
