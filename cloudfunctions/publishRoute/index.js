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
      title,
      description,
      cover_images,
      start_point,
      end_point,
      waypoints,
      path,
      distance,
      difficulty,
      road_condition,
      best_seasons,
      scenic_spots
    } = event;

    if (!title || !title.trim()) {
      return { code: -1, message: '路线标题为必填项', data: {} };
    }

    const newRoute = {
      _openid: openid,
      title: title.trim(),
      description: description || '',
      cover_images: cover_images || [],
      start_point: start_point || '',
      end_point: end_point || '',
      waypoints: waypoints || [],
      path: path || [],
      distance: distance || 0,
      difficulty: difficulty || 'normal',
      road_condition: road_condition || '',
      best_seasons: best_seasons || [],
      scenic_spots: scenic_spots || [],
      stats: {
        rating: 0,
        rating_count: 0,
        checkin_count: 0,
        favorite_count: 0,
        view_count: 0
      },
      checkin_count: 0,
      favorite_count: 0,
      view_count: 0,
      is_featured: false,
      status: 'published',
      created_at: now,
      updated_at: now
    };

    const addRes = await db.collection('routes').add({ data: newRoute });

    await db.collection('users')
      .where({ _openid: openid })
      .update({
        data: {
          'stats.route_count': _.inc(1),
          updated_at: now
        }
      });

    return {
      code: 0,
      message: 'success',
      data: { route_id: addRes._id }
    };
  } catch (err) {
    return {
      code: -1,
      message: '发布路线失败',
      error: err.message
    };
  }
};
