const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  try {
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;
    const now = db.serverDate();

    const userRes = await db.collection('users').where({ _openid: openid }).get();

    let userInfo;
    if (userRes.data.length === 0) {
      const newUser = {
        _openid: openid,
        nickname: '骑友',
        avatar: '',
        bio: '',
        tags: [],
        bike: '',
        stats: {
          total_distance: 0,
          ride_days: 0,
          route_count: 0,
          checkin_count: 0,
          favorite_count: 0
        },
        created_at: now,
        updated_at: now
      };
      const addRes = await db.collection('users').add({ data: newUser });
      userInfo = { _id: addRes._id, ...newUser };
    } else {
      userInfo = userRes.data[0];
    }

    return {
      code: 0,
      message: 'success',
      data: { openid, userInfo }
    };
  } catch (err) {
    return {
      code: -1,
      message: '登录失败',
      error: err.message
    };
  }
};
