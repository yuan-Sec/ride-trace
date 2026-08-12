const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  try {
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;
    const { page = 1, pageSize = 10 } = event;
    const skip = (page - 1) * parseInt(pageSize);

    const [favRes, countRes] = await Promise.all([
      db.collection('favorites')
        .where({ _openid: openid })
        .orderBy('created_at', 'desc')
        .skip(skip)
        .limit(parseInt(pageSize))
        .get(),
      db.collection('favorites').where({ _openid: openid }).count()
    ]);

    const list = favRes.data;
    const total = countRes.total;
    const hasMore = skip + list.length < total;

    const routeIds = [...new Set(list.map(f => f.route_id))];
    const routesMap = {};
    if (routeIds.length > 0) {
      const routesRes = await db.collection('routes')
        .where({ _id: _.in(routeIds) })
        .get();
      routesRes.data.forEach(r => {
        routesMap[r._id] = r;
      });
    }
    list.forEach(f => {
      f.route = routesMap[f.route_id] || null;
    });

    return {
      code: 0,
      message: 'success',
      data: { list, total, page, pageSize, hasMore }
    };
  } catch (err) {
    return {
      code: -1,
      message: '获取我的收藏失败',
      error: err.message
    };
  }
};
