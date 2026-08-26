const path = require('path');
const express = require('express');

const app = express();
const port = Number(process.env.PORT) || 3100;
const cover = '/uploads/demo/route-cover.svg';
const avatar = '/uploads/demo/avatar.svg';
const user = { id: 'demo-user', nickname: '秦岭追风者', avatar, bio: '周末骑行，分享真实路况。', tags: ['摩旅', '风景'], bike: 'ADV 500' };
const favorites = new Set();

const routes = [
  {
    _id: 'demo-qinling-loop',
    title: '秦岭分水岭周末环线',
    description: '从城市南郊出发，沿山路穿过林带与观景平台。弯道较多，建议白天结伴骑行。',
    cover_images: [cover],
    start_point: { name: '长安区集合点', lat: 34.1086, lng: 108.9162 },
    end_point: { name: '沣峪口', lat: 34.0556, lng: 108.8268 },
    path: [
      { lat: 34.1086, lng: 108.9162 }, { lat: 34.092, lng: 108.891 },
      { lat: 34.074, lng: 108.855 }, { lat: 34.0556, lng: 108.8268 }
    ],
    distance: 68.4,
    difficulty: '进阶',
    best_seasons: ['春', '秋'],
    road_condition: '以铺装山路为主，雨后部分路段湿滑。',
    scenic_spots: [{ name: '秦岭观景台', image: cover, lat: 34.074, lng: 108.855 }],
    is_featured: true,
    creator: user,
    stats: { rating: 4.9, rating_count: 37, checkin_count: 126, favorite_count: 342, view_count: 2801 },
    created_at: '2026-08-24T08:00:00.000Z'
  },
  {
    _id: 'demo-lishan-sunset',
    title: '骊山落日观景线',
    description: '适合傍晚出发的短途观景路线，沿途补给方便，新手也能轻松完成。',
    cover_images: [cover],
    start_point: { name: '临潼城区', lat: 34.3726, lng: 109.2142 },
    end_point: { name: '骊山观景点', lat: 34.3552, lng: 109.1965 },
    path: [{ lat: 34.3726, lng: 109.2142 }, { lat: 34.364, lng: 109.204 }, { lat: 34.3552, lng: 109.1965 }],
    distance: 21.7,
    difficulty: '新手',
    best_seasons: ['夏', '秋'],
    road_condition: '全程铺装路面，节假日车流较大。',
    scenic_spots: [{ name: '落日平台', image: cover, lat: 34.3552, lng: 109.1965 }],
    is_featured: true,
    creator: { ...user, id: 'demo-user-2', nickname: '长安骑手' },
    stats: { rating: 4.7, rating_count: 22, checkin_count: 88, favorite_count: 196, view_count: 1620 },
    created_at: '2026-08-23T10:30:00.000Z'
  },
  {
    _id: 'demo-weihe-greenway',
    title: '渭河绿道轻骑路线',
    description: '城市周边轻松骑行线路，路面平缓，适合熟悉车辆与周末放松。',
    cover_images: [cover],
    start_point: { name: '灞河湿地', lat: 34.345, lng: 109.044 },
    end_point: { name: '渭河大桥', lat: 34.409, lng: 108.998 },
    path: [{ lat: 34.345, lng: 109.044 }, { lat: 34.377, lng: 109.021 }, { lat: 34.409, lng: 108.998 }],
    distance: 32.5,
    difficulty: '新手',
    best_seasons: ['春', '夏', '秋'],
    road_condition: '平缓铺装道路，注意非机动车与行人。',
    scenic_spots: [],
    is_featured: false,
    creator: { ...user, id: 'demo-user-3', nickname: '风与自由' },
    stats: { rating: 4.6, rating_count: 16, checkin_count: 53, favorite_count: 121, view_count: 903 },
    created_at: '2026-08-25T06:20:00.000Z'
  }
];

const checkins = [{
  _id: 'demo-checkin-1', route_id: 'demo-qinling-loop', route_title: '秦岭分水岭周末环线',
  images: [cover], content: '清晨出发车少景美，山里温差明显，记得带一件外套。', rating: 5,
  ride_date: '2026-08-24', companions: 3, weather: '晴', like_count: 18,
  user, created_at: '2026-08-24T12:00:00.000Z'
}];

function ok(res, data = {}, message = 'success', status = 200) {
  res.status(status).json({ code: 0, message, data });
}

function page(list, query) {
  const pageNumber = Math.max(1, Number(query.page) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(query.pageSize) || 10));
  const start = (pageNumber - 1) * pageSize;
  return { list: list.slice(start, start + pageSize), total: list.length, page: pageNumber, pageSize, hasMore: start + pageSize < list.length };
}

function decoratedRoute(route) {
  return { ...route, is_favorited: favorites.has(route._id), stats: { ...route.stats, favorite_count: route.stats.favorite_count + (favorites.has(route._id) ? 1 : 0) } };
}

app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));
app.use('/uploads/demo', express.static(path.resolve(__dirname, '..', 'demo-assets')));
app.get('/health', (req, res) => ok(res, { status: 'demo' }));
app.post('/api/auth/login', (req, res) => ok(res, { token: 'demo-token', openid: 'demo-openid', user }));
app.get('/api/routes', (req, res) => {
  let result = routes.slice();
  if (req.query.type === 'featured') result = result.filter(item => item.is_featured);
  if (req.query.keyword) {
    const keyword = String(req.query.keyword).toLowerCase();
    result = result.filter(item => `${item.title}${item.description}${item.start_point.name}${item.end_point.name}`.toLowerCase().includes(keyword));
  }
  if (req.query.difficulty) result = result.filter(item => item.difficulty === req.query.difficulty);
  if (req.query.type === 'nearby') result = result.map((item, index) => ({ ...item, distance_from_user_m: 1200 + index * 4300 }));
  ok(res, page(result.map(decoratedRoute), req.query));
});
app.post('/api/routes', (req, res) => {
  const route = { ...req.body, _id: `demo-${Date.now()}`, creator: user, stats: { rating: 0, rating_count: 0, checkin_count: 0, favorite_count: 0, view_count: 0 }, created_at: new Date().toISOString() };
  routes.unshift(route);
  ok(res, { route_id: route._id }, '路线发布成功', 201);
});
app.get('/api/routes/:id/checkins', (req, res) => ok(res, page(checkins.filter(item => item.route_id === req.params.id), req.query)));
app.get('/api/routes/:id', (req, res) => {
  const route = routes.find(item => item._id === req.params.id);
  if (!route) return res.status(404).json({ code: 'NOT_FOUND', message: '路线不存在' });
  ok(res, { ...decoratedRoute(route), recent_checkins: checkins.filter(item => item.route_id === route._id).slice(0, 3) });
});
app.get('/api/user/profile', (req, res) => ok(res, { ...user, stats: { total_distance: 328.6, ride_days: 18, route_count: 3, checkin_count: 12, favorite_count: favorites.size } }));
app.post('/api/user/profile', (req, res) => { Object.assign(user, req.body); ok(res, user); });
app.get('/api/user/routes', (req, res) => ok(res, page(routes.filter(item => item.creator.id === user.id).map(decoratedRoute), req.query)));
app.get('/api/user/checkins', (req, res) => ok(res, page(checkins, req.query)));
app.get('/api/user/favorites', (req, res) => ok(res, page(routes.filter(item => favorites.has(item._id)).map(decoratedRoute), req.query)));
app.post('/api/favorites/toggle', (req, res) => {
  const id = req.body.route_id;
  if (favorites.has(id)) favorites.delete(id); else favorites.add(id);
  ok(res, { is_favorited: favorites.has(id) });
});
app.post('/api/checkins', (req, res) => {
  const route = routes.find(item => item._id === req.body.route_id);
  const item = { _id: `checkin-${Date.now()}`, route_id: req.body.route_id, route_title: route ? route.title : '骑行路线', images: req.body.images || [], content: req.body.comment || '', rating: req.body.rating, ride_date: req.body.ride_date, companions: req.body.companions, weather: req.body.weather, like_count: 0, user, created_at: new Date().toISOString() };
  checkins.unshift(item);
  if (route) route.stats.checkin_count += 1;
  ok(res, { checkin_id: item._id }, '打卡成功', 201);
});
app.post(['/api/feedback', '/api/reports', '/api/users/block'], (req, res) => ok(res, { accepted: true }, '已提交', 201));
app.delete('/api/account', (req, res) => ok(res, { deleted: true }, '演示账号已重置'));
app.use((req, res) => res.status(404).json({ code: 'NOT_FOUND', message: '演示接口不存在' }));

app.listen(port, '127.0.0.1', () => console.log(`RideTrace demo API listening on http://127.0.0.1:${port}`));
