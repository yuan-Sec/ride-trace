const jwt = require('jsonwebtoken');
const { AppError } = require('../errors');

function createAuth(pool, config) {
  function signToken(user) {
    return jwt.sign({ sub: user.id }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
  }

  async function resolveUser(req) {
    const authorization = req.get('authorization') || '';
    if (!authorization.startsWith('Bearer ')) return null;
    const token = authorization.slice(7).trim();
    if (!token) return null;
    let payload;
    try {
      payload = jwt.verify(token, config.jwtSecret);
    } catch (error) {
      throw new AppError(401, 'INVALID_TOKEN', '登录已过期，请重新登录');
    }
    const result = await pool.query(
      `SELECT id, openid, nickname, avatar_url, status
       FROM users WHERE id = $1 AND status = 'active'`,
      [payload.sub]
    );
    if (result.rowCount === 0) {
      throw new AppError(401, 'INVALID_TOKEN', '登录已过期，请重新登录');
    }
    return result.rows[0];
  }

  async function authenticate(req, res, next) {
    try {
      req.user = await resolveUser(req);
      if (!req.user) throw new AppError(401, 'AUTH_REQUIRED', '请先登录');
      next();
    } catch (error) {
      next(error);
    }
  }

  async function optionalAuth(req, res, next) {
    try {
      req.user = await resolveUser(req);
      next();
    } catch (error) {
      next(error);
    }
  }

  return { signToken, authenticate, optionalAuth };
}

module.exports = createAuth;
