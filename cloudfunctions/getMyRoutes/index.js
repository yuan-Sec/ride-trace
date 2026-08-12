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

    const [routesRes, countRes] = await Promise.all([
      db.collection('routes')
        .where({ _openid: openid })
        .orderBy('created_at', 'desc')
        .skip(skip)
        .limit(parseInt(pageSize))
        .get(),
      db.collection('routes').where({ _openid: openid }).count()
    ]);

    const list = routesRes.data;
    const total = countRes.total;
    const hasMore = skip + list.length < total;

    return {
      code: 0,
      message: 'success',
      data: { list, total, page, pageSize, hasMore }
    };
  } catch (err) {
    return {
      code: -1,
      message: '获取我的路线失败',
      error: err.message
    };
  }
};
