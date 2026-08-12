const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

exports.main = async (event, context) => {
  try {
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;
    const now = db.serverDate();

    const {
      route_id,
      images,
      comment,
      rating,
      ride_date,
      companions,
      weather
    } = event;

    if (!route_id) {
      return { code: -1, message: '缺少 route_id 参数', data: {} };
    }

    const newCheckin = {
      _openid: openid,
      route_id,
      images: images || [],
      comment: comment || '',
      rating: rating || 0,
      ride_date: ride_date || '',
      companions: companions || [],
      weather: weather || '',
      created_at: now,
      updated_at: now
    };

    const addRes = await db.collection('checkins').add({ data: newCheckin });

    const allCheckinsRes = await db.collection('checkins')
      .where({ route_id, rating: _.gt(0) })
      .get();

    const ratedCheckins = allCheckinsRes.data;
    const ratingCount = ratedCheckins.length;
    const avgRating = ratingCount > 0
      ? ratedCheckins.reduce((sum, c) => sum + (c.rating || 0), 0) / ratingCount
      : 0;

    await db.collection('routes').doc(route_id).update({
      data: {
        checkin_count: _.inc(1),
        'stats.checkin_count': _.inc(1),
        'stats.rating': Math.round(avgRating * 10) / 10,
        'stats.rating_count': _.inc(1),
        updated_at: now
      }
    });

    await db.collection('users')
      .where({ _openid: openid })
      .update({
        data: {
          'stats.checkin_count': _.inc(1),
          updated_at: now
        }
      });

    return {
      code: 0,
      message: 'success',
      data: { checkin_id: addRes._id }
    };
  } catch (err) {
    return {
      code: -1,
      message: '发布打卡失败',
      error: err.message
    };
  }
};
