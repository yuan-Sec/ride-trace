const assert = require('assert');
const map = require('../miniprogram/utils/map.js');

const oneDegreeAtEquator = map.getDistance(0, 0, 0, 1);
assert.ok(oneDegreeAtEquator > 111 && oneDegreeAtEquator < 112);

const mixedShapeDistance = map.getPathDistance([
  { latitude: 34, longitude: 108 },
  { lat: 34.01, lng: 108 }
]);
assert.ok(mixedShapeDistance > 1 && mixedShapeDistance < 1.2);

const straight = Array.from({ length: 101 }, (_, index) => ({
  lat: 34 + index * 0.0001,
  lng: 108
}));
assert.strictEqual(map.simplifyPath(straight, 5).length, 2);

const withTurn = [
  { lat: 34, lng: 108 },
  { lat: 34.001, lng: 108 },
  { lat: 34.001, lng: 108.001 }
];
assert.strictEqual(map.simplifyPath(withTurn, 5).length, 3);

console.log('Map tests passed.');
