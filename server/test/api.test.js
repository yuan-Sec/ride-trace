process.env.NODE_ENV = 'test';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const createApp = require('../src/app');
const { gcj02ToWgs84, wgs84ToGcj02 } = require('../src/utils/coordinates');
const { routeBody } = require('../src/validation');

const config = {
  env: 'test',
  jwtSecret: 'test-secret-at-least-thirty-two-characters',
  jwtExpiresIn: '1h',
  uploadDir: __dirname,
  trustProxy: false,
  wechatMockLogin: true,
  wechatAppId: '',
  wechatAppSecret: ''
};
const pool = {
  async query(sql, params) {
    if (sql === 'SELECT 1') return { rowCount: 1, rows: [{ '?column?': 1 }] };
    if (sql.includes('INSERT INTO users(openid)')) {
      return {
        rowCount: 1,
        rows: [{
          id: '11111111-1111-4111-8111-111111111111',
          openid: `mock-${params[0]}`,
          nickname: '骑友',
          avatar_url: '',
          status: 'active'
        }]
      };
    }
    throw new Error(`Unexpected query: ${sql}`);
  }
};
const app = createApp({ pool, config });

test('health endpoint responds', async () => {
  const response = await request(app).get('/health').expect(200);
  assert.equal(response.body.code, 0);
  assert.equal(response.body.data.status, 'ok');
});

test('nearby route search requires coordinates', async () => {
  const response = await request(app).get('/api/routes?type=nearby').expect(400);
  assert.equal(response.body.code, 'LOCATION_REQUIRED');
});

test('development mock login accepts a normal wx.login code', async () => {
  const response = await request(app).post('/api/auth/login').send({ code: 'wx-generated-code' }).expect(200);
  assert.equal(response.body.code, 0);
  assert.ok(response.body.data.token);
  assert.match(response.body.data.openid, /^mock-/);
});

test('route publication requires authentication', async () => {
  const response = await request(app).post('/api/routes').send({}).expect(401);
  assert.equal(response.body.code, 'AUTH_REQUIRED');
});

test('route payload schema accepts a minimal valid route', () => {
  const result = routeBody.parse({
    title: '环湖骑行',
    cover_images: ['/uploads/routes/cover.jpg'],
    start_point: { name: '起点', lat: 34.34, lng: 108.93 },
    end_point: { name: '终点', lat: 34.35, lng: 108.94 },
    path: [{ lat: 34.34, lng: 108.93 }, { lat: 34.35, lng: 108.94 }],
    distance: 12.5,
    difficulty: '新手'
  });
  assert.equal(result.title, '环湖骑行');
});

test('GCJ-02 conversion is approximately reversible', () => {
  const wgs = gcj02ToWgs84(34.3416, 108.9398);
  const gcj = wgs84ToGcj02(wgs.lat, wgs.lng);
  assert.ok(Math.abs(gcj.lat - 34.3416) < 0.00002);
  assert.ok(Math.abs(gcj.lng - 108.9398) < 0.00002);
});
