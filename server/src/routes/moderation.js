const express = require('express');
const { z } = require('zod');
const asyncHandler = require('../middleware/async-handler');
const { success } = require('../utils/response');
const { AppError, notFound } = require('../errors');
const { withTransaction } = require('../db');

const feedbackBody = z.object({
  content: z.string().trim().min(2).max(2000),
  client: z.string().trim().min(1).max(30).default('weapp'),
  client_version: z.string().trim().max(30).default('')
});
const reportBody = z.object({
  target_type: z.enum(['route', 'checkin', 'user']),
  target_id: z.string().uuid(),
  reason: z.string().trim().min(2).max(100),
  detail: z.string().trim().max(1000).default('')
});
const blockBody = z.object({ target_user_id: z.string().uuid() });

async function targetExists(pool, type, id) {
  const table = { route: 'routes', checkin: 'checkins', user: 'users' }[type];
  const result = await pool.query(`SELECT 1 FROM ${table} WHERE id = $1`, [id]);
  return result.rowCount > 0;
}

module.exports = function createModerationRouter({ pool, auth }) {
  const router = express.Router();
  router.use(auth.authenticate);

  router.post('/feedback', asyncHandler(async (req, res) => {
    const body = feedbackBody.parse(req.body);
    const result = await pool.query(
      `INSERT INTO feedback(user_id, content, client, client_version)
       VALUES($1, $2, $3, $4) RETURNING id`,
      [req.user.id, body.content, body.client, body.client_version]
    );
    return success(res, { feedback_id: result.rows[0].id }, '感谢反馈', 201);
  }));

  router.post('/reports', asyncHandler(async (req, res) => {
    const body = reportBody.parse(req.body);
    if (!(await targetExists(pool, body.target_type, body.target_id))) throw notFound('举报对象不存在');
    const result = await pool.query(
      `INSERT INTO reports(reporter_user_id, target_type, target_id, reason, detail)
       VALUES($1, $2, $3, $4, $5) RETURNING id`,
      [req.user.id, body.target_type, body.target_id, body.reason, body.detail]
    );
    return success(res, { report_id: result.rows[0].id }, '举报已提交', 201);
  }));

  router.post('/users/block', asyncHandler(async (req, res) => {
    const { target_user_id: targetId } = blockBody.parse(req.body);
    if (targetId === req.user.id) throw new AppError(400, 'CANNOT_BLOCK_SELF', '不能屏蔽自己');
    const target = await pool.query("SELECT 1 FROM users WHERE id = $1 AND status = 'active'", [targetId]);
    if (!target.rowCount) throw notFound('用户不存在');
    await pool.query(
      `INSERT INTO blocked_users(user_id, blocked_user_id) VALUES($1, $2)
       ON CONFLICT(user_id, blocked_user_id) DO NOTHING`,
      [req.user.id, targetId]
    );
    return success(res, { blocked: true }, '已屏蔽');
  }));

  router.delete('/account', asyncHandler(async (req, res) => {
    await withTransaction(pool, client => client.query('DELETE FROM users WHERE id = $1', [req.user.id]));
    return success(res, { deleted: true }, '账号已注销');
  }));

  return router;
};
