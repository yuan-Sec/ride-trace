function number(value) {
  return value === null || value === undefined ? 0 : Number(value);
}

function serializeRoute(row) {
  return {
    _id: row.id,
    title: row.title,
    description: row.description || '',
    cover_images: row.cover_images || [],
    start_point: row.start_point || {},
    end_point: row.end_point || {},
    waypoints: row.waypoints || [],
    path: row.path || [],
    distance: number(row.distance_km),
    distance_from_user_m: row.distance_from_user_m === null || row.distance_from_user_m === undefined
      ? undefined : Math.round(Number(row.distance_from_user_m)),
    difficulty: row.difficulty,
    best_seasons: row.best_seasons || [],
    road_condition: row.road_condition || '',
    scenic_spots: row.scenic_spots || [],
    is_featured: !!row.is_featured,
    is_favorited: !!row.is_favorited,
    creator: {
      id: row.creator_id || row.user_id,
      nickname: row.creator_nickname || '骑友',
      avatar: row.creator_avatar || ''
    },
    stats: {
      rating: number(row.rating),
      rating_count: number(row.rating_count),
      checkin_count: number(row.checkin_count),
      favorite_count: number(row.favorite_count),
      view_count: number(row.view_count)
    },
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

module.exports = { serializeRoute };
