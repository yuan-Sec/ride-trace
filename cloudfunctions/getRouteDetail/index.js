const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  try {
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;
    const { route_id } = event;

    if (!route_id) {
      return { code: -1, message: '缺少 route_id 参数', data: {} };
    }

    const routeRes = await db.collection('routes').doc(route_id).get();
    const route = routeRes.data;

    await db.collection('routes').doc(route_id).update({
      data: {
        view_count: _.inc(1),
        'stats.view_count': _.inc(1)
      }
    });

    let creator = { nickname: '骑友', avatar: '' };
    if (route._openid) {
      const creatorRes = await db.collection('users')
        .where({ _openid: route._openid })
        .get();
      if (creatorRes.data.length > 0) {
        creator = { nickname: creatorRes.data[0].nickname, avatar: creatorRes.data[0].avatar };
      }
    }

    const checkinRes = await db.collection('checkins')
      .where({ route_id })
      .orderBy('created_at', 'desc')
      .limit(3)
      .get();

    const checkinOpenids = [...new Set(checkinRes.data.map(c => c._openid))];
    const checkinUsersMap = {};
    if (checkinOpenids.length > 0) {
      const cuRes = await db.collection('users')
        .where({ _openid: _.in(checkinOpenids) })
        .get();
      cuRes.data.forEach(u => {
        checkinUsersMap[u._openid] = { nickname: u.nickname, avatar: u.avatar };
      });
    }
    const recent_checkins = checkinRes.data.map(c => ({
      ...c,
      user: checkinUsersMap[c._openid] || { nickname: '骑友', avatar: '' }
    }));

    const favRes = await db.collection('favorites')
      .where({ _openid: openid, route_id })
      .get();
    const is_favorited = favRes.data.length > 0;

    return {
      code: 0,
      message: 'success',
      data: { ...route, creator, recent_checkins, is_favorited }
    };
  } catch (err) {
    return {
      code: -1,
      message: '获取路线详情失败',
      error: err.message
    };
  }
};
