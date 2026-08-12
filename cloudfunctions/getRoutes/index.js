const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  try {
    const {
      type = 'hot',
      page = 1,
      pageSize = 10,
      difficulty,
      location
    } = event;
    const skip = (page - 1) * parseInt(pageSize);

    const where = {};
    if (difficulty) where.difficulty = difficulty;
    if (location) where.location = location;
    if (type === 'featured') where.is_featured = true;

    const orderField =
      type === 'hot' ? 'checkin_count'
      : type === 'latest' ? 'created_at'
      : type === 'featured' ? 'created_at'
      : 'checkin_count';

    const [routesRes, countRes] = await Promise.all([
      db.collection('routes')
        .where(where)
        .orderBy(orderField, 'desc')
        .skip(skip)
        .limit(parseInt(pageSize))
        .get(),
      db.collection('routes').where(where).count()
    ]);

    const list = routesRes.data;
    const total = countRes.total;
    const hasMore = skip + list.length < total;

    const openids = [...new Set(list.map(r => r._openid))];
    const usersMap = {};
    if (openids.length > 0) {
      const usersRes = await db.collection('users')
        .where({ _openid: _.in(openids) })
        .get();
      usersRes.data.forEach(u => {
        usersMap[u._openid] = { nickname: u.nickname, avatar: u.avatar };
      });
    }
    list.forEach(r => {
      r.creator = usersMap[r._openid] || { nickname: '骑友', avatar: '' };
    });

    return {
      code: 0,
      message: 'success',
      data: { list, total, page, pageSize, hasMore }
    };
  } catch (err) {
    return {
      code: -1,
      message: '获取路线列表失败',
      error: err.message
    };
  }
};
