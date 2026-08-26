const crypto = require('crypto');
const express = require('express');
const { z } = require('zod');
const asyncHandler = require('../middleware/async-handler');
const { AppError } = require('../errors');
const { success } = require('../utils/response');

const loginBody = z.object({ code: z.string().trim().min(1).max(256) });

async function exchangeWechatCode(code, config) {
  if (config.wechatMockLogin) {
    return {
      openid: `mock_${crypto.createHash('sha256').update(code).digest('hex').slice(0, 32)}`,
      sessionKey: ''
    };
  }
  if (!config.wechatAppId || !config.wechatAppSecret) {
    throw new AppError(503, 'WECHAT_NOT_CONFIGURED', '微信登录尚未配置');
  }
  const query = new URLSearchParams({
    appid: config.wechatAppId,
    secret: config.wechatAppSecret,
    js_code: code,
    grant_type: 'authorization_code'
  });
  const response = await fetch(`https://api.weixin.qq.com/sns/jscode2session?${query}`, {
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new AppError(502, 'WECHAT_UNAVAILABLE', '微信登录服务暂不可用');
  const data = await response.json();
  if (!data.openid || data.errcode) {
    throw new AppError(401, 'WECHAT_LOGIN_FAILED', '微信登录凭证无效');
  }
  return { openid: data.openid, sessionKey: data.session_key || '' };
}

module.exports = function createAuthRouter({ pool, auth, config }) {
  const router = express.Router();

  router.post('/login', asyncHandler(async (req, res) => {
    const { code } = loginBody.parse(req.body);
    const session = await exchangeWechatCode(code, config);
    const result = await pool.query(
      `INSERT INTO users(openid)
       VALUES($1)
       ON CONFLICT(openid) DO UPDATE SET updated_at = NOW()
       RETURNING id, openid, nickname, avatar_url, status`,
      [session.openid]
    );
    const user = result.rows[0];
    if (user.status !== 'active') throw new AppError(403, 'ACCOUNT_SUSPENDED', '账号当前不可用');
    return success(res, {
      token: auth.signToken(user),
      openid: user.openid,
      user: { id: user.id, nickname: user.nickname, avatar: user.avatar_url }
    });
  }));

  return router;
};

module.exports.exchangeWechatCode = exchangeWechatCode;
