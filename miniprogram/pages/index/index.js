// pages/index/index.js - 首页
const app = getApp();
const request = require('../../utils/request.js');
const util = require('../../utils/util.js');
const map = require('../../utils/map.js');
const imageUtil = require('../../utils/image.js');

Page({
  data: {
    // Banner
    banners: [],
    // Tab
    tabs: [{ key: 'hot', name: '热门' }, { key: 'nearby', name: '附近' }, { key: 'latest', name: '最新' }],
    activeTab: 'hot',
    // 路线列表
    routeList: [],
    page: 1,
    pageSize: 10,
    hasMore: true,
    loading: false,
    // 搜索
    searchKeyword: '',
    // 城市定位
    location: null,
    // 系统信息
    statusBarHeight: 20,
    navBarHeight: 44
  },

  onLoad() {
    const sys = app.globalData.systemInfo || wx.getSystemInfoSync();
    this.setData({
      statusBarHeight: sys.statusBarHeight || 20,
      navBarHeight: 44
    });
    this.loadBanners();
    this.loadRoutes(true);
  },

  onShow() {
    // 如果从发布页返回，刷新列表
    if (this.data.needsRefresh) {
      this.setData({ needsRefresh: false });
      this.loadRoutes(true);
    }
  },

  // 加载Banner（精选路线）
  async loadBanners() {
    try {
      const data = await request.call('getRoutes', { type: 'featured', page: 1, pageSize: 5 });
      // 获取banner的封面图列表，从精选路线取得
      const featuredRoutes = data.list || [];
      const banners = featuredRoutes.map(r => ({
        id: r._id,
        title: r.title,
        cover: imageUtil.resolveImageUrl((r.cover_images && r.cover_images[0]) || ''),
        rating: r.stats ? r.stats.rating : 0,
        checkin_count: r.stats ? r.stats.checkin_count : (r.checkin_count || 0)
      }));
      this.setData({ banners });
    } catch (e) {
      console.log('banner load fail', e);
    }
  },

  // 加载路线列表
  async loadRoutes(reset) {
    if (this.data.loading) return;
    if (!reset && !this.data.hasMore) return;

    this.setData({ loading: true });

    const page = reset ? 1 : this.data.page;
    try {
      const data = await request.call('getRoutes', {
        type: this.data.activeTab,
        page: page,
        pageSize: this.data.pageSize,
        latitude: this.data.activeTab === 'nearby' && this.data.location
          ? this.data.location.lat : undefined,
        longitude: this.data.activeTab === 'nearby' && this.data.location
          ? this.data.location.lng : undefined,
        radius_km: this.data.activeTab === 'nearby' ? 100 : undefined,
        keyword: this.data.searchKeyword
      });

      const newList = data.list || [];
      // 格式化每条路线
      newList.forEach(r => {
        r.cover = imageUtil.resolveImageUrl((r.cover_images && r.cover_images[0]) || '');
        r.ratingVal = r.stats ? r.stats.rating : (r.rating || 0);
        r.checkinCount = r.stats ? r.stats.checkin_count : (r.checkin_count || 0);
        r.distanceText = util.formatDistance(r.distance);
        r.timeAgo = util.timeAgo(r.created_at);
        r.diffClass = util.difficultyClass(r.difficulty);
        r.creatorAvatar = r.creator ? r.creator.avatar : '';
        r.creatorName = r.creator ? r.creator.nickname : '未知用户';
      });

      const routeList = reset ? newList : this.data.routeList.concat(newList);

      this.setData({
        routeList: routeList,
        page: page + 1,
        hasMore: data.hasMore !== false,
        loading: false
      });
    } catch (err) {
      console.error('loadRoutes err', err);
      this.setData({ loading: false });
    }
  },

  // 切换Tab
  onTabChange(e) {
    const key = e.currentTarget.dataset.key;
    if (key === this.data.activeTab) return;

    // 附近需要定位
    if (key === 'nearby' && !this.data.location) {
      this.getLocation(() => {
        this.setData({ activeTab: key });
        this.loadRoutes(true);
      });
    } else {
      this.setData({ activeTab: key });
      this.loadRoutes(true);
    }
  },

  // 获取定位
  getLocation(callback) {
    wx.getLocation({
      type: 'gcj02',
      success: (res) => {
        const location = { lat: res.latitude, lng: res.longitude };
        this.setData({ location });
        if (callback) callback();
      },
      fail: () => {
        util.showToast('无法获取定位，已显示全部路线');
        if (callback) callback();
      }
    });
  },

  // 搜索输入
  onSearchInput(e) {
    this.setData({ searchKeyword: e.detail.value });
  },

  // 搜索确认
  onSearchConfirm() {
    this.loadRoutes(true);
  },

  // 点击Banner
  onBannerTap(e) {
    const id = e.currentTarget.dataset.id;
    util.navigateTo('/pages/route-detail/route-detail?id=' + id);
  },

  // 点击路线卡片
  onRouteTap(e) {
    const id = e.currentTarget.dataset.id;
    util.navigateTo('/pages/route-detail/route-detail?id=' + id);
  },

  // 下拉刷新
  onPullDownRefresh() {
    this.loadBanners();
    this.loadRoutes(true);
    setTimeout(() => wx.stopPullDownRefresh(), 1000);
  },

  // 上拉加载
  onReachBottom() {
    this.loadRoutes(false);
  }
});
