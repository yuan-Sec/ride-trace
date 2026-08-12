const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  try {
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;

    const userRes = await db.collection('users')
      .where({ _openid: openid })
      .get();

    if (userRes.data.length === 0) {
      return { code: -1, message: '用户不存在', data: {} };
    }

    return {
      code: 0,
      message: 'success',
      data: { user: userRes.data[0] }
    };
  } catch (err) {
    return {
      code: -1,
      message: '获取用户信息失败',
      error: err.message
    };
  }
};
