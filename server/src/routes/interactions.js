const express = require('express');
const { z } = require('zod');
const asyncHandler = require('../middleware/async-handler');
const { success } = require('../utils/response');
const { notFound } = require('../errors');
const { withTransaction } = require('../db');

const checkinBody = z.object({
  route_id: z.string().uuid(),
  images: z.array(z.string().max(500)).min(1).max(9),
  comment: z.string().trim().max(1000).default(''),
  rating: z.coerce.number().int().min(1).max(5),
  ride_date: z.coerce.date(),
  companions: z.coerce.number().int().min(1).max(100).default(1),
  weather: z.enum(['晴', '阴', '雨', '雪', '']).default('')
});

const favoriteBody = z.object({ route_id: z.string().uuid() });

module.exports = function createInteractionsRouter({ pool, auth }) {
  const router = express.Router();
  router.use(auth.authenticate);

  router.post('/checkins', asyncHandler(async (req, res) => {
    const body = checkinBody.parse(req.body);
    const checkinId = await withTransaction(pool, async client => {
      const route = await client.query(
        "SELECT id FROM routes WHERE id = $1 AND status = 'published' FOR UPDATE",
        [body.route_id]
      );
      if (!route.rowCount) throw notFound('路线不存在');
      const inserted = await client.query(
        `INSERT INTO checkins(route_id, user_id, images, content, rating, ride_date, companions, weather)
         VALUES($1, $2, $3::jsonb, $4, $5, $6, $7, $8) RETURNING id`,
        [body.route_id, req.user.id, JSON.stringify(body.images), body.comment, body.rating,
          body.ride_date, body.companions, body.weather]
      );
      await client.query(
        `UPDATE routes r SET
          checkin_count = stats.count,
          rating_count = stats.count,
          rating = stats.rating
         FROM (
           SELECT COUNT(*)::integer AS count, COALESCE(AVG(rating), 0)::numeric(3,2) AS rating
           FROM checkins WHERE route_id = $1 AND status = 'published'
         ) stats WHERE r.id = $1`,
        [body.route_id]
      );
      return inserted.rows[0].id;
    });
    return success(res, { checkin_id: checkinId }, '打卡成功', 201);
  }));

  router.post('/favorites/toggle', asyncHandler(async (req, res) => {
    const { route_id: routeId } = favoriteBody.parse(req.body);
    const isFavorited = await withTransaction(pool, async client => {
      const route = await client.query(
        "SELECT id FROM routes WHERE id = $1 AND status = 'published' FOR UPDATE",
        [routeId]
      );
      if (!route.rowCount) throw notFound('路线不存在');
      const existing = await client.query(
        'SELECT 1 FROM favorites WHERE user_id = $1 AND route_id = $2',
        [req.user.id, routeId]
      );
      let state;
      if (existing.rowCount) {
        await client.query('DELETE FROM favorites WHERE user_id = $1 AND route_id = $2', [req.user.id, routeId]);
        state = false;
      } else {
        await client.query('INSERT INTO favorites(user_id, route_id) VALUES($1, $2)', [req.user.id, routeId]);
        state = true;
      }
      await client.query(
        `UPDATE routes SET favorite_count = (
          SELECT COUNT(*)::integer FROM favorites WHERE route_id = $1
        ) WHERE id = $1`,
        [routeId]
      );
      return state;
    });
    return success(res, { is_favorited: isFavorited });
  }));

  return router;
};
