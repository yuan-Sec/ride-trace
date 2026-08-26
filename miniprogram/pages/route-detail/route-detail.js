// pages/route-detail/route-detail.js - 路线详情页
const app = getApp();
const request = require('../../utils/request.js');
const util = require('../../utils/util.js');
const mapUtil = require('../../utils/map.js');
const auth = require('../../utils/auth.js');
const image = require('../../utils/image.js');

Page({
  data: {
    routeId: '',
    loading: true,
    route: null,
    center: { latitude: 34.3416, longitude: 108.9398 },
    scale: 14,
    markers: [],
    polyline: [],
    endPoint: { latitude: 34.3416, longitude: 108.9398, name: '' },
    showFullDesc: false,
    descCollapsible: false,
    isFavorited: false,
    favToggling: false
  },

  onLoad(options) {
    const id = options.id || '';
    if (!id) {
      util.showToast('路线不存在');
      setTimeout(() => util.navigateBack(1), 1500);
      return;
    }
    this.setData({ routeId: id });
    this.loadDetail(id);
  },

  onPullDownRefresh() {
    this.loadDetail(this.data.routeId).then(() => wx.stopPullDownRefresh());
  },

  async loadDetail(id) {
    this.setData({ loading: true });
    try {
      const data = await request.call('getRouteDetail', { route_id: id }, {
        showLoading: true,
        loadingText: '加载中...'
      });
      this.normalize(data);
    } catch (err) {
      console.error('loadDetail err', err);
      this.setData({ loading: false });
    }
  },

  normalize(data) {
    if (!data) {
      this.setData({ loading: false });
      return;
    }

    const path = data.path || data.points || [];
    const start = data.start || data.start_point || {};
    const end = data.end || data.end_point || {};
    const startName = data.start_name || start.name || '起点';
    const endName = data.end_name || end.name || '终点';

    const stats = data.stats || {};
    const rating = stats.rating || data.rating || 0;
    const ratingCount = stats.rating_count || data.rating_count || 0;
    const checkinTotal = stats.checkin_count || data.checkin_count || 0;

    // 风景点
    const rawScenic = data.scenic_spots || data.scenics || data.spots || [];
    const scenicSpots = rawScenic.map((s, i) => ({
      id: 'spot_' + i,
      name: s.name || '风景点',
      image: image.resolveImageUrl(s.image || s.cover || ''),
      lat: s.lat || (s.point && s.point.lat) || (s.location && s.location.lat) || 0,
      lng: s.lng || (s.point && s.point.lng) || (s.location && s.location.lng) || 0
    }));

    // 打卡（最多3条）
    const rawCheckins = data.recent_checkins || data.checkins || [];
    const checkins = rawCheckins.slice(0, 3).map(c => ({
      _id: c._id || '',
      avatar: image.resolveImageUrl((c.user && c.user.avatar) || c.avatar || ''),
      nickname: (c.user && c.user.nickname) || c.nickname || '骑友',
      rating: c.rating || 5,
      stars: this.buildStars(c.rating || 5),
      timeText: util.timeAgo(c.created_at),
      content: c.content || '',
      photos: image.resolveImageUrls(c.images || c.photos || []),
      likeCount: c.like_count || 0
    }));

    const route = {
      title: data.title || '未知路线',
      rating: rating,
      ratingText: (rating % 1 === 0) ? rating.toFixed(0) : rating.toFixed(1),
      ratingCount: ratingCount,
      creatorAvatar: image.resolveImageUrl((data.creator && data.creator.avatar) || ''),
      creatorName: (data.creator && data.creator.nickname) || '未知用户',
      createdAtText: util.formatDate(data.created_at),
      startName: startName,
      endName: endName,
      distanceText: util.formatDistance(data.distance),
      difficulty: data.difficulty || '进阶',
      diffClass: util.difficultyClass(data.difficulty),
      bestSeason: Array.isArray(data.best_seasons) && data.best_seasons.length
        ? data.best_seasons.join('、')
        : (data.best_season || data.season || '四季皆宜'),
      description: data.description || '暂无描述',
      scenicSpots: scenicSpots,
      hasScenic: scenicSpots.length > 0,
      scenicImages: scenicSpots.map(s => s.image).filter(u => !!u),
      checkins: checkins,
      checkinCount: checkins.length,
      checkinTotal: checkinTotal,
      creatorId: (data.creator && (data.creator._id || data.creator.id)) || data.creator_id || ''
    };

    // 地图轨迹
    const polylinePoints = mapUtil.toPolyline(path);
    const polyline = polylinePoints.length > 0
      ? [{ points: polylinePoints, color: '#FF6B35', width: 6, arrowLine: false }]
      : [];
    const center = mapUtil.getCenter(path);

    // markers
    const markers = [];
    if (path.length > 0) {
      const first = path[0];
      markers.push({
        id: 0,
        latitude: start.lat || first.lat || first.latitude,
        longitude: start.lng || first.lng || first.longitude,
        iconPath: '/images/markers/start.png',
        width: 28,
        height: 28,
        callout: {
          content: '起点', color: '#FFFFFF', fontSize: 11,
          borderRadius: 8, bgColor: '#F44336', padding: 6,
          display: 'ALWAYS', textAlign: 'center'
        }
      });
      if (path.length > 1) {
        const last = path[path.length - 1];
        markers.push({
          id: 1,
          latitude: end.lat || last.lat || last.latitude,
          longitude: end.lng || last.lng || last.longitude,
          iconPath: '/images/markers/end.png',
          width: 28,
          height: 28,
          callout: {
            content: '终点', color: '#FFFFFF', fontSize: 11,
            borderRadius: 8, bgColor: '#2196F3', padding: 6,
            display: 'ALWAYS', textAlign: 'center'
          }
        });
      }
      scenicSpots.forEach((s, i) => {
        if (s.lat && s.lng) {
          markers.push({
            id: i + 100,
            latitude: s.lat,
            longitude: s.lng,
            iconPath: '/images/markers/scenic.png',
            width: 26,
            height: 26,
            callout: {
              content: s.name, color: '#333333', fontSize: 11,
              borderRadius: 8, bgColor: '#FFC107', padding: 6,
              display: 'BYCLICK', textAlign: 'center'
            }
          });
        }
      });
    }

    // 导航终点
    let endPoint;
    if (path.length > 1) {
      const last = path[path.length - 1];
      endPoint = {
        latitude: end.lat || last.lat || last.latitude || center.latitude,
        longitude: end.lng || last.lng || last.longitude || center.longitude,
        name: endName
      };
    } else {
      endPoint = { latitude: center.latitude, longitude: center.longitude, name: route.title };
    }

    const descCollapsible = route.description.length > 80;

    this.setData({
      loading: false,
      route: route,
      center: center,
      markers: markers,
      polyline: polyline,
      endPoint: endPoint,
      isFavorited: !!data.is_favorited,
      descCollapsible: descCollapsible,
      showFullDesc: !descCollapsible
    });
  },

  buildStars(rating) {
    const r = Math.round(rating || 0);
    const arr = [];
    for (let i = 1; i <= 5; i++) {
      arr.push({ active: i <= r, i: i });
    }
    return arr;
  },

  // 展开/收起描述
  toggleDesc() {
    this.setData({ showFullDesc: !this.data.showFullDesc });
  },

  // 预览风景点大图
  onScenicTap(e) {
    const imgs = this.data.route.scenicImages;
    if (!imgs.length) return;
    const idx = e.currentTarget.dataset.index;
    const current = imgs[idx] || imgs[0];
    image.previewImage(imgs, current);
  },

  // 预览打卡照片
  onCheckinPhotoTap(e) {
    const urls = e.currentTarget.dataset.urls || [];
    if (!urls.length) return;
    const current = e.currentTarget.dataset.current || urls[0];
    image.previewImage(urls, current);
  },

  // 查看全部打卡
  onAllCheckins() {
    util.navigateTo('/pages/my-checkins/my-checkins?route_id=' + this.data.routeId);
  },

  // 收藏/取消收藏
  async onFavorite() {
    if (this.data.favToggling) return;
    try {
      await auth.ensureLogin();
    } catch (e) {
      util.showToast('请先登录');
      return;
    }
    this.setData({ favToggling: true });
    try {
      const res = await request.call('toggleFavorite', { route_id: this.data.routeId });
      const fav = (res && typeof res.is_favorited === 'boolean')
        ? res.is_favorited : !this.data.isFavorited;
      this.setData({ isFavorited: fav, favToggling: false });
      util.showToast(fav ? '已收藏' : '已取消收藏', 'none', 1500);
    } catch (err) {
      console.error('toggleFavorite err', err);
      this.setData({ favToggling: false });
    }
  },

  // 打卡
  async onCheckin() {
    try {
      await auth.ensureLogin();
    } catch (e) {
      util.showToast('请先登录');
      return;
    }
    const title = this.data.route ? this.data.route.title : '';
    util.navigateTo(
      '/pages/checkin/checkin?route_id=' + this.data.routeId +
      '&route_title=' + encodeURIComponent(title)
    );
  },

  // 导航 - 打开微信内置地图
  onNavigate() {
    const ep = this.data.endPoint || this.data.center;
    wx.openLocation({
      latitude: ep.latitude,
      longitude: ep.longitude,
      name: ep.name || (this.data.route ? this.data.route.title : '路线终点'),
      address: this.data.route ? this.data.route.endName : '',
      scale: 16
    });
  },

  onSafetyAction() {
    const actions = ['举报路线'];
    if (this.data.route && this.data.route.creatorId) actions.push('屏蔽该作者');
    wx.showActionSheet({
      itemList: actions,
      success: (res) => {
        if (res.tapIndex === 0) this.chooseReportReason();
        if (res.tapIndex === 1) this.blockCreator();
      }
    });
  },

  async chooseReportReason() {
    try {
      await auth.ensureLogin();
    } catch (e) {
      util.showToast('请先登录');
      return;
    }
    const reasons = ['危险或违法路线', '虚假或过期信息', '侵权内容', '垃圾广告', '其他'];
    wx.showActionSheet({
      itemList: reasons,
      success: async (res) => {
        try {
          await request.call('reportContent', {
            target_type: 'route',
            target_id: this.data.routeId,
            reason: reasons[res.tapIndex]
          });
          util.showToast('举报已提交', 'success');
        } catch (err) {
          console.error('report route fail', err);
        }
      }
    });
  },

  blockCreator() {
    const creatorId = this.data.route && this.data.route.creatorId;
    if (!creatorId) return;
    wx.showModal({
      title: '屏蔽作者',
      content: '屏蔽后将尽量不再向你展示该作者发布的内容。',
      confirmText: '确认屏蔽',
      success: async (res) => {
        if (!res.confirm) return;
        try {
          await auth.ensureLogin();
          await request.call('blockUser', { target_user_id: creatorId });
          util.showToast('已屏蔽', 'success');
          setTimeout(() => util.navigateBack(1), 800);
        } catch (err) {
          console.error('block user fail', err);
        }
      }
    });
  },

  onShareAppMessage() {
    return {
      title: this.data.route ? this.data.route.title : '骑迹路线分享',
      path: '/pages/route-detail/route-detail?id=' + this.data.routeId
    };
  }
});
