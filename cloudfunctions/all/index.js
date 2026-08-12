const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;

// ==================== Handler Functions ====================

async function handleLogin(event, openid) {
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

  return { openid, userInfo };
}

async function handleGetRoutes(event) {
  const {
    type = 'hot', page = 1, pageSize = 10, difficulty, location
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
    db.collection('routes').where(where).orderBy(orderField, 'desc')
      .skip(skip).limit(parseInt(pageSize)).get(),
    db.collection('routes').where(where).count()
  ]);

  const list = routesRes.data;
  const total = countRes.total;
  const hasMore = skip + list.length < total;

  const openids = [...new Set(list.map(r => r._openid))];
  const usersMap = {};
  if (openids.length > 0) {
    const usersRes = await db.collection('users').where({ _openid: _.in(openids) }).get();
    usersRes.data.forEach(u => {
      usersMap[u._openid] = { nickname: u.nickname, avatar: u.avatar };
    });
  }
  list.forEach(r => {
    r.creator = usersMap[r._openid] || { nickname: '骑友', avatar: '' };
  });

  return { list, total, page, pageSize, hasMore };
}

async function handleGetRouteDetail(event, openid) {
  const { route_id } = event;

  if (!route_id) {
    return { code: -1, message: '缺少 route_id 参数', data: {} };
  }

  const routeRes = await db.collection('routes').doc(route_id).get();
  const route = routeRes.data;

  await db.collection('routes').doc(route_id).update({
    data: { view_count: _.inc(1), 'stats.view_count': _.inc(1) }
  });

  let creator = { nickname: '骑友', avatar: '' };
  if (route._openid) {
    const creatorRes = await db.collection('users').where({ _openid: route._openid }).get();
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
    const cuRes = await db.collection('users').where({ _openid: _.in(checkinOpenids) }).get();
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

  return { ...route, creator, recent_checkins, is_favorited };
}

async function handlePublishRoute(event, openid) {
  const now = db.serverDate();

  const {
    title, description, cover_images, start_point, end_point,
    waypoints, path, distance, difficulty, road_condition,
    best_seasons, scenic_spots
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
      rating: 0, rating_count: 0, checkin_count: 0,
      favorite_count: 0, view_count: 0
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
      data: { 'stats.route_count': _.inc(1), updated_at: now }
    });

  return { route_id: addRes._id };
}

async function handlePublishCheckin(event, openid) {
  const now = db.serverDate();

  const {
    route_id, images, comment, rating, ride_date, companions, weather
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
      data: { 'stats.checkin_count': _.inc(1), updated_at: now }
    });

  return { checkin_id: addRes._id };
}

async function handleToggleFavorite(event, openid) {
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
        data: { 'stats.favorite_count': _.inc(-1), updated_at: now }
      });

    return { is_favorited: false };
  } else {
    await db.collection('favorites').add({
      data: { _openid: openid, route_id, created_at: now }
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
        data: { 'stats.favorite_count': _.inc(1), updated_at: now }
      });

    return { is_favorited: true };
  }
}

async function handleGetUserProfile(openid) {
  const userRes = await db.collection('users').where({ _openid: openid }).get();
  if (userRes.data.length === 0) {
    return { code: -1, message: '用户不存在', data: {} };
  }
  return { user: userRes.data[0] };
}

async function handleUpdateUserProfile(event, openid) {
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

  return {};
}

async function handleGetMyRoutes(event, openid) {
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

  return { list, total, page, pageSize, hasMore };
}

async function handleGetMyCheckins(event, openid) {
  const { page = 1, pageSize = 10 } = event;
  const skip = (page - 1) * parseInt(pageSize);

  const [checkinsRes, countRes] = await Promise.all([
    db.collection('checkins')
      .where({ _openid: openid })
      .orderBy('created_at', 'desc')
      .skip(skip)
      .limit(parseInt(pageSize))
      .get(),
    db.collection('checkins').where({ _openid: openid }).count()
  ]);

  const list = checkinsRes.data;
  const total = countRes.total;
  const hasMore = skip + list.length < total;

  const routeIds = [...new Set(list.map(c => c.route_id))];
  const routesMap = {};
  if (routeIds.length > 0) {
    const routesRes = await db.collection('routes')
      .where({ _id: _.in(routeIds) })
      .get();
    routesRes.data.forEach(r => {
      routesMap[r._id] = {
        title: r.title,
        cover_image: (r.cover_images && r.cover_images[0]) || ''
      };
    });
  }
  list.forEach(c => {
    c.route = routesMap[c.route_id] || { title: '已删除路线', cover_image: '' };
  });

  return { list, total, page, pageSize, hasMore };
}

async function handleGetMyFavorites(event, openid) {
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

  return { list, total, page, pageSize, hasMore };
}

// ==================== Action Router ====================

exports.main = async (event, context) => {
  try {
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;
    const action = event.action;

    let result;

    switch (action) {
      case 'login':
        result = await handleLogin(event, openid);
        break;
      case 'getRoutes':
        result = await handleGetRoutes(event);
        break;
      case 'getRouteDetail':
        result = await handleGetRouteDetail(event, openid);
        break;
      case 'publishRoute':
        result = await handlePublishRoute(event, openid);
        break;
      case 'publishCheckin':
        result = await handlePublishCheckin(event, openid);
        break;
      case 'toggleFavorite':
        result = await handleToggleFavorite(event, openid);
        break;
      case 'getUserProfile':
        result = await handleGetUserProfile(openid);
        break;
      case 'updateUserProfile':
        result = await handleUpdateUserProfile(event, openid);
        break;
      case 'getMyRoutes':
        result = await handleGetMyRoutes(event, openid);
        break;
      case 'getMyCheckins':
        result = await handleGetMyCheckins(event, openid);
        break;
      case 'getMyFavorites':
        result = await handleGetMyFavorites(event, openid);
        break;
      default:
        return {
          code: -1,
          message: `不支持的操作: ${action}`,
          data: {}
        };
    }

    if (result && result.code === -1) {
      return result;
    }

    return {
      code: 0,
      message: 'success',
      data: result
    };
  } catch (err) {
    return {
      code: -1,
      message: '错误描述',
      error: err.message
    };
  }
};
