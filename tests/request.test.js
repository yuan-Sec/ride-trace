const assert = require('assert');

global.wx = {
  getAccountInfoSync() {
    return { miniProgram: { envVersion: 'release' } };
  }
};

const request = require('../miniprogram/utils/request.js');

const nearbyUrl = request.buildUrl('getRoutes', {
  type: 'nearby',
  latitude: 34.3416,
  longitude: 108.9398,
  radius_km: 100,
  keyword: '秦岭'
});
assert.ok(nearbyUrl.startsWith('https://ride.teamspeakk.xyz/api/routes?'));
assert.ok(nearbyUrl.includes('latitude=34.3416'));
assert.ok(nearbyUrl.includes('keyword=%E7%A7%A6%E5%B2%AD'));

const detailUrl = request.buildUrl('getRouteDetail', { route_id: 'route 1' });
assert.strictEqual(detailUrl, 'https://ride.teamspeakk.xyz/api/routes/route%201');

assert.strictEqual(request.buildUrl('deleteAccount', {}), 'https://ride.teamspeakk.xyz/api/account');

console.log('Request contract tests passed.');
