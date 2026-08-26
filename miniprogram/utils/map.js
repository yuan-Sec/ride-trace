// utils/map.js - 地图工具函数

// 计算两点间距离（Haversine公式）
function getDistance(lat1, lng1, lat2, lng2) {
  const rad = (deg) => deg * Math.PI / 180;
  const R = 6371; // 地球半径km
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// 计算路径总距离
function getPathDistance(points) {
  if (!points || points.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const previous = normalizePoint(points[i - 1]);
    const current = normalizePoint(points[i]);
    total += getDistance(previous.lat, previous.lng, current.lat, current.lng);
  }
  return total;
}

function normalizePoint(point) {
  return {
    lat: Number(point.lat !== undefined ? point.lat : point.latitude),
    lng: Number(point.lng !== undefined ? point.lng : point.longitude)
  };
}

// 点到线段的近似距离（米）；局部轨迹使用等距投影即可满足抽稀需求。
function perpendicularDistanceMeters(point, start, end) {
  const p = normalizePoint(point);
  const a = normalizePoint(start);
  const b = normalizePoint(end);
  const meanLat = (a.lat + b.lat + p.lat) / 3 * Math.PI / 180;
  const metersPerLng = 111320 * Math.cos(meanLat);
  const ax = a.lng * metersPerLng;
  const ay = a.lat * 110540;
  const bx = b.lng * metersPerLng;
  const by = b.lat * 110540;
  const px = p.lng * metersPerLng;
  const py = p.lat * 110540;
  const dx = bx - ax;
  const dy = by - ay;
  if (dx === 0 && dy === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

// Douglas-Peucker 路径抽稀，toleranceMeters 的单位为米。
function simplifyPath(points, toleranceMeters) {
  if (!points || points.length <= 2) return points || [];
  const tolerance = Number(toleranceMeters) > 0 ? Number(toleranceMeters) : 10;

  const keep = new Array(points.length).fill(false);
  keep[0] = true;
  keep[points.length - 1] = true;
  const segments = [[0, points.length - 1]];

  while (segments.length > 0) {
    const segment = segments.pop();
    const startIndex = segment[0];
    const endIndex = segment[1];
    let maxDistance = 0;
    let splitIndex = -1;
    for (let i = startIndex + 1; i < endIndex; i++) {
      const distance = perpendicularDistanceMeters(points[i], points[startIndex], points[endIndex]);
      if (distance > maxDistance) {
        maxDistance = distance;
        splitIndex = i;
      }
    }
    if (splitIndex !== -1 && maxDistance > tolerance) {
      keep[splitIndex] = true;
      segments.push([startIndex, splitIndex], [splitIndex, endIndex]);
    }
  }

  return points.filter((point, index) => keep[index]);
}

// 获取路径中心点
function getCenter(points) {
  if (!points || points.length === 0) {
    return { latitude: 34.3416, longitude: 108.9398 }; // 默认西安
  }
  let lat = 0, lng = 0;
  for (const p of points) {
    lat += p.lat || p.latitude || 0;
    lng += p.lng || p.longitude || 0;
  }
  return {
    latitude: lat / points.length,
    longitude: lng / points.length
  };
}

// 获取路径边界（用于自适应缩放）
function getBounds(points) {
  if (!points || points.length === 0) {
    return { north: 34.5, south: 34.2, east: 109.0, west: 108.8 };
  }
  let north = -90, south = 90, east = -180, west = 180;
  for (const p of points) {
    const lat = p.lat || p.latitude || 0;
    const lng = p.lng || p.longitude || 0;
    if (lat > north) north = lat;
    if (lat < south) south = lat;
    if (lng > east) east = lng;
    if (lng < west) west = lng;
  }
  return { north, south, east, west };
}

// 腾讯地图坐标系转换（GCJ02→WGS84 不需要，小程序内置就是GCJ02）
// 路径点转polyline格式
function toPolyline(points) {
  return points.map(p => ({
    latitude: p.lat || p.latitude,
    longitude: p.lng || p.longitude
  }));
}

// 格式化坐标用于map组件markers
function toMarker(point, id, iconPath, title) {
  return {
    id: id,
    latitude: point.lat || point.latitude,
    longitude: point.lng || point.longitude,
    iconPath: iconPath || '/images/icons/marker.png',
    title: title || '',
    width: 28,
    height: 28
  };
}

module.exports = {
  getDistance,
  getPathDistance,
  simplifyPath,
  getCenter,
  getBounds,
  toPolyline,
  toMarker
};
