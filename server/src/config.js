const path = require('path');
require('dotenv').config({ path: process.env.ENV_FILE || path.resolve(__dirname, '..', '.env') });

const isProduction = process.env.NODE_ENV === 'production';
const jwtSecret = process.env.JWT_SECRET || 'development-only-change-me-please';

if (isProduction && jwtSecret === 'development-only-change-me-please') {
  throw new Error('Production requires a strong JWT_SECRET');
}
if (isProduction && (!process.env.WECHAT_APP_ID || !process.env.WECHAT_APP_SECRET)) {
  throw new Error('Production requires WECHAT_APP_ID and WECHAT_APP_SECRET');
}

module.exports = {
  env: process.env.NODE_ENV || 'development',
  isProduction,
  port: Number(process.env.PORT) || 3000,
  databaseUrl: process.env.DATABASE_URL || 'postgres://ridetrace:ridetrace@localhost:5432/ridetrace',
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '30d',
  wechatAppId: process.env.WECHAT_APP_ID || '',
  wechatAppSecret: process.env.WECHAT_APP_SECRET || '',
  wechatMockLogin: !isProduction && process.env.WECHAT_MOCK_LOGIN === 'true',
  publicBaseUrl: (process.env.PUBLIC_BASE_URL || 'http://127.0.0.1:3000').replace(/\/$/, ''),
  uploadDir: path.resolve(__dirname, '..', process.env.UPLOAD_DIR || './data/uploads'),
  trustProxy: process.env.TRUST_PROXY === 'true'
};
