const assert = require('assert');

let definition;
global.Page = page => { definition = page; };
global.wx = {
  setStorageSync() {},
  getStorageSync() { return null; },
  removeStorageSync() {},
  offLocationChange() {},
  stopLocationUpdate() {},
  setKeepScreenOn() {}
};

require('../miniprogram/pages/ride-record/ride-record.js');

function createPage() {
  const page = Object.assign({}, definition);
  page.data = JSON.parse(JSON.stringify(definition.data));
  page.setData = patch => Object.assign(page.data, patch);
  return page;
}

const page = createPage();
assert.strictEqual(page.formatDuration(0), '0:00:00');
assert.strictEqual(page.formatDuration(3661), '1:01:01');

const now = Date.now();
page.data.status = 'recording';
page.data.path = [{ lat: 34, lng: 108, timestamp: now - 10000, accuracy: 5, speed: 0 }];
page.activeStartedAt = now - 10000;
page.accumulatedMs = 0;
page.acceptLocation({ latitude: 34.001, longitude: 108, accuracy: 5, speed: 11 });
assert.strictEqual(page.data.path.length, 2);
assert.ok(page.data.distanceKm > 0.1);

const acceptedCount = page.data.path.length;
page.acceptLocation({ latitude: 34.001001, longitude: 108, accuracy: 5, speed: 0 });
assert.strictEqual(page.data.path.length, acceptedCount, 'GPS drift should be ignored');

page.acceptLocation({ latitude: 35, longitude: 109, accuracy: 5, speed: 0 });
assert.strictEqual(page.data.path.length, acceptedCount, 'impossible location jump should be ignored');

console.log('Ride record tests passed.');
