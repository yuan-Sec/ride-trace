const express = require('express');
const { z } = require('zod');
const asyncHandler = require('../middleware/async-handler');
const { success } = require('../utils/response');
const { serializeRoute } = require('../utils/route-serializer');

const profileBody = z.object({
  nickname: z.string().trim().min(1).max(80).optional(),
  avatar: z.string().trim().max(500).optional(),
  bio: z.string().trim().max(500).optional(),
  tags: z.array(z.string().trim().min(1).max(30)).max(10).optional(),
  bike: z.string().trim().max(120).optional()
}).refine(value => Object.keys(value).length > 0, '至少提交一个资料字段');

const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10)
});

function pagination(rows, page, pageSize) {
  const total = rows.length ? Number(rows[0].total_count) : 0;
  return {
    list: rows.map(row => {
      const copy = { ...row };
      delete copy.total_count;
      return copy;
    }),
    total,
    page,
    pageSize,
    hasMore: page * pageSize < total
  };
}

module.exports = function createUserRouter({ pool, auth }) {
  const router = express.Router();
  router.use(auth.authenticate);

  router.get('/profile', asyncHandler(async (req, res) => {
    const result = await pool.query(
      `SELECT u.id, u.nickname, u.avatar_url, u.bio, u.tags, u.bike,
        (SELECT COALESCE(SUM(r.distance_km), 0) FROM checkins c JOIN routes r ON r.id = c.route_id
          WHERE c.user_id = u.id AND c.status = 'published') AS total_distance,
        (SELECT COUNT(DISTINCT c.ride_date) FROM checkins c
          WHERE c.user_id = u.id AND c.status = 'published') AS ride_days,
        (SELECT COUNT(*) FROM routes r WHERE r.user_id = u.id AND r.status = 'published') AS route_count,
        (SELECT COUNT(*) FROM checkins c WHERE c.user_id = u.id AND c.status = 'published') AS checkin_count,
        (SELECT COUNT(*) FROM favorites f WHERE f.user_id = u.id) AS favorite_count
       FROM users u WHERE u.id = $1`,
      [req.user.id]
    );
    const user = result.rows[0];
    return success(res, {
      id: user.id,
      nickname: user.nickname,
      avatar: user.avatar_url,
      bio: user.bio,
      tags: user.tags || [],
      bike: user.bike,
      stats: {
        total_distance: Number(user.total_distance),
        ride_days: Number(user.ride_days),
        route_count: Number(user.route_count),
        checkin_count: Number(user.checkin_count),
        favorite_count: Number(user.favorite_count)
      }
    });
  }));

  router.post('/profile', asyncHandler(async (req, res) => {
    const body = profileBody.parse(req.body);
    const current = await pool.query('SELECT nickname, avatar_url, bio, tags, bike FROM users WHERE id = $1', [req.user.id]);
    const previous = current.rows[0];
    const result = await pool.query(
      `UPDATE users SET nickname = $2, avatar_url = $3, bio = $4, tags = $5, bike = $6
       WHERE id = $1 RETURNING id, nickname, avatar_url, bio, tags, bike`,
      [
        req.user.id,
        body.nickname ?? previous.nickname,
        body.avatar ?? previous.avatar_url,
        body.bio ?? previous.bio,
        JSON.stringify(body.tags ?? previous.tags),
        body.bike ?? previous.bike
      ]
    );
    const user = result.rows[0];
    return success(res, { ...user, avatar: user.avatar_url });
  }));

  router.get('/routes', asyncHandler(async (req, res) => {
    const { page, pageSize } = pageQuery.parse(req.query);
    const offset = (page - 1) * pageSize;
    const result = await pool.query(
      `SELECT r.*, u.id AS creator_id, u.nickname AS creator_nickname, u.avatar_url AS creator_avatar,
        COUNT(*) OVER() AS total_count
       FROM routes r JOIN users u ON u.id = r.user_id
       WHERE r.user_id = $1 AND r.status <> 'hidden'
       ORDER BY r.created_at DESC LIMIT $2 OFFSET $3`,
      [req.user.id, pageSize, offset]
    );
    const data = pagination(result.rows, page, pageSize);
    data.list = data.list.map(serializeRoute);
    return success(res, data);
  }));

  router.get('/checkins', asyncHandler(async (req, res) => {
    const { page, pageSize } = pageQuery.parse(req.query);
    const offset = (page - 1) * pageSize;
    const result = await pool.query(
      `SELECT c.id AS _id, c.images, c.content, c.rating, c.ride_date, c.companions,
        c.weather, c.like_count, c.created_at, r.id AS route_id, r.title AS route_title,
        r.cover_images AS route_cover, COUNT(*) OVER() AS total_count
       FROM checkins c JOIN routes r ON r.id = c.route_id
       WHERE c.user_id = $1 AND c.status <> 'hidden'
       ORDER BY c.created_at DESC LIMIT $2 OFFSET $3`,
      [req.user.id, pageSize, offset]
    );
    return success(res, pagination(result.rows, page, pageSize));
  }));

  router.get('/favorites', asyncHandler(async (req, res) => {
    const { page, pageSize } = pageQuery.parse(req.query);
    const offset = (page - 1) * pageSize;
    const result = await pool.query(
      `SELECT r.*, u.id AS creator_id, u.nickname AS creator_nickname, u.avatar_url AS creator_avatar,
        TRUE AS is_favorited, COUNT(*) OVER() AS total_count
       FROM favorites f
       JOIN routes r ON r.id = f.route_id
       JOIN users u ON u.id = r.user_id
       WHERE f.user_id = $1 AND r.status = 'published'
         AND NOT EXISTS (SELECT 1 FROM blocked_users b WHERE b.user_id = $1 AND b.blocked_user_id = r.user_id)
       ORDER BY f.created_at DESC LIMIT $2 OFFSET $3`,
      [req.user.id, pageSize, offset]
    );
    const data = pagination(result.rows, page, pageSize);
    data.list = data.list.map(serializeRoute);
    return success(res, data);
  }));

  return router;
};
