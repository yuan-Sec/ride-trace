const baseUrl = (process.env.API_BASE_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');

async function api(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'content-type': 'application/json',
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      ...(options.headers || {})
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const payload = await response.json();
  if (!response.ok || payload.code !== 0) {
    throw new Error(`${options.method || 'GET'} ${path}: ${response.status} ${JSON.stringify(payload)}`);
  }
  return payload.data;
}

async function main() {
  const suffix = Date.now();
  const login = await api('/api/auth/login', {
    method: 'POST',
    body: { code: `smoke-${suffix}` }
  });
  const token = login.token;
  const route = await api('/api/routes', {
    method: 'POST',
    token,
    body: {
      title: `冒烟测试路线 ${suffix}`,
      description: '自动化端到端验证数据，账号注销后会级联清理。',
      cover_images: ['/uploads/routes/smoke-test.jpg'],
      start_point: { name: '西安钟楼', lat: 34.2611, lng: 108.9422 },
      end_point: { name: '大雁塔', lat: 34.2182, lng: 108.9642 },
      path: [{ lat: 34.2611, lng: 108.9422 }, { lat: 34.2182, lng: 108.9642 }],
      distance: 7.2,
      difficulty: '新手',
      best_seasons: ['春', '秋']
    }
  });
  const routeId = route.route_id;
  const nearby = await api('/api/routes?type=nearby&latitude=34.2611&longitude=108.9422&radius_km=5');
  if (!nearby.list.some(item => item._id === routeId)) throw new Error('附近检索没有返回新发布路线');
  await api('/api/favorites/toggle', { method: 'POST', token, body: { route_id: routeId } });
  await api('/api/checkins', {
    method: 'POST',
    token,
    body: {
      route_id: routeId,
      images: ['/uploads/checkins/smoke-test.jpg'],
      comment: '冒烟测试打卡',
      rating: 5,
      ride_date: new Date().toISOString().slice(0, 10),
      companions: 1,
      weather: '晴'
    }
  });
  const detail = await api(`/api/routes/${routeId}`, { token });
  if (detail.stats.checkin_count !== 1 || !detail.is_favorited) throw new Error('路线统计或收藏状态不正确');
  const checkins = await api(`/api/routes/${routeId}/checkins`, { token });
  if (checkins.total !== 1) throw new Error('路线打卡列表数量不正确');
  await api('/api/account', { method: 'DELETE', token });
  console.log('Smoke test passed: login → route → nearby → favorite → checkin → detail → account cleanup');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
