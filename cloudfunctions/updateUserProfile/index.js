const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  try {
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;
    const now = db.serverDate();

    const { nickname, avatar, bio, tags, bike } = event;

    const updateData = { updated_at: now };
    if (nickname !== undefined) updateData.nickname = nickname;
    if (avatar !== undefined) updateData.avatar = avatar;
    if (bio !== undefined) updateData.bio = bio;
    if (tags !== undefined) updateData.tags = tags;
    if (bike !== undefined) updateData.bike = bike;

    const res = await db.collection('users')
      .where({ _openid: openid })
      .update({ data: updateData });

    if (res.stats.updated === 0) {
      return { code: -1, message: '用户不存在', data: {} };
    }

    return {
      code: 0,
      message: 'success',
      data: {}
    };
  } catch (err) {
    return {
      code: -1,
      message: '更新用户信息失败',
      error: err.message
    };
  }
};
