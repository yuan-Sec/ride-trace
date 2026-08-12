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
    total += getDistance(points[i - 1].lat, points[i - 1].lng, points[i].lat, points[i].lng);
  }
  return total;
}

// 路径抽稀（Douglas-Peucker算法简化版）
function simplifyPath(points, tolerance) {
  if (!points || points.length <= 2) return points || [];
  tolerance = tolerance || 0.0001;

  const result = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const last = result[result.length - 1];
    const dist = getDistance(last.lat, last.lng, points[i].lat, points[i].lng);
    if (dist > tolerance) {
      result.push(points[i]);
    }
  }
  result.push(points[points.length - 1]);
  return result;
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
