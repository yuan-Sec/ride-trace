const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  try {
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;
    const now = db.serverDate();
    const { route_id } = event;

    if (!route_id) {
      return { code: -1, message: '缺少 route_id 参数', data: {} };
    }

    const favRes = await db.collection('favorites')
      .where({ _openid: openid, route_id })
      .get();

    if (favRes.data.length > 0) {
      await db.collection('favorites').doc(favRes.data[0]._id).remove();

      await db.collection('routes').doc(route_id).update({
        data: {
          favorite_count: _.inc(-1),
          'stats.favorite_count': _.inc(-1)
        }
      });

      await db.collection('users')
        .where({ _openid: openid })
        .update({
          data: {
            'stats.favorite_count': _.inc(-1),
            updated_at: now
          }
        });

      return {
        code: 0,
        message: 'success',
        data: { is_favorited: false }
      };
    } else {
      await db.collection('favorites').add({
        data: {
          _openid: openid,
          route_id,
          created_at: now
        }
      });

      await db.collection('routes').doc(route_id).update({
        data: {
          favorite_count: _.inc(1),
          'stats.favorite_count': _.inc(1)
        }
      });

      await db.collection('users')
        .where({ _openid: openid })
        .update({
          data: {
            'stats.favorite_count': _.inc(1),
            updated_at: now
          }
        });

      return {
        code: 0,
        message: 'success',
        data: { is_favorited: true }
      };
    }
  } catch (err) {
    return {
      code: -1,
      message: '收藏操作失败',
      error: err.message
    };
  }
};
