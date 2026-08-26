const express = require('express');
const helmet = require('helmet');
const pinoHttp = require('pino-http');
const { rateLimit } = require('express-rate-limit');
const createAuth = require('./middleware/auth');
const errorHandler = require('./middleware/error-handler');
const createAuthRouter = require('./routes/auth');
const createUserRouter = require('./routes/user');
const createRoutesRouter = require('./routes/routes');
const createInteractionsRouter = require('./routes/interactions');
const createModerationRouter = require('./routes/moderation');
const createUploadRouter = require('./routes/upload');
const { success } = require('./utils/response');

function createApp({ pool, config }) {
  const app = express();
  const auth = createAuth(pool, config);

  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', 1);
  app.use(pinoHttp({ autoLogging: config.env !== 'test' }));
  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '50kb' }));
  app.use('/uploads', express.static(config.uploadDir, {
    immutable: true,
    maxAge: '30d',
    fallthrough: false
  }));
  app.use('/api', rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: config.env === 'test' ? 10000 : 500,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { code: 'RATE_LIMITED', message: '请求过于频繁，请稍后再试' }
  }));

  app.get('/health', async (req, res, next) => {
    try {
      await pool.query('SELECT 1');
      return success(res, { status: 'ok' });
    } catch (error) {
      return next(error);
    }
  });

  app.use('/api/auth', createAuthRouter({ pool, auth, config }));
  app.use('/api/user', createUserRouter({ pool, auth, config }));
  app.use('/api/routes', createRoutesRouter({ pool, auth, config }));
  app.use('/api', createInteractionsRouter({ pool, auth, config }));
  app.use('/api', createModerationRouter({ pool, auth, config }));
  app.use('/api', createUploadRouter({ pool, auth, config }));

  app.use((req, res) => res.status(404).json({ code: 'NOT_FOUND', message: '接口不存在' }));
  app.use(errorHandler);
  return app;
}

module.exports = createApp;
