// pages/map/map.js - 地图页
const app = getApp();
const request = require('../../utils/request.js');
const util = require('../../utils/util.js');
const mapUtil = require('../../utils/map.js');
const imageUtil = require('../../utils/image.js');

Page({
  data: {
    // 地图
    latitude: 34.3416,
    longitude: 108.9398,
    scale: 8,
    markers: [],
    // 路线数据
    routes: [],
    // 选中的路线（点击marker后显示）
    selectedRoute: null,
    // 筛选
    showFilter: false,
    filterDifficulty: '',
    difficultyOptions: ['全部', '新手', '进阶', '高级'],
    // loading
    loading: false
  },

  onLoad() {
    this.getLocation();
  },

  onShow() {
    if (this.data.needsRefresh) {
      this.setData({ needsRefresh: false });
      this.loadRoutes();
    }
  },

  // 获取定位
  getLocation() {
    wx.getLocation({
      type: 'gcj02',
      success: (res) => {
        this.setData({
          latitude: res.latitude,
          longitude: res.longitude
        });
        this.loadRoutes();
      },
      fail: () => {
        // 定位失败用默认位置
        this.loadRoutes();
      }
    });
  },

  // 加载路线
  async loadRoutes() {
    this.setData({ loading: true });
    try {
      const data = await request.call('getRoutes', {
        type: 'latest',
        page: 1,
        pageSize: 50,
        difficulty: this.data.filterDifficulty || ''
      });

      const routes = data.list || [];
      // 生成markers
      const markers = [];
      routes.forEach((route, idx) => {
        const sp = route.start_point || {};
        const lat = sp.lat || (sp.location && sp.location.lat) || sp.latitude;
        const lng = sp.lng || (sp.location && sp.location.lng) || sp.longitude;
        if (lat && lng) {
          markers.push({
            id: idx,
            latitude: lat,
            longitude: lng,
            iconPath: '/images/icons/marker.png',
            width: 32,
            height: 32,
            callout: {
              content: route.title || '未命名路线',
              color: '#333333',
              fontSize: 12,
              borderRadius: 8,
              bgColor: '#FFFFFF',
              padding: 6,
              display: 'BYCLICK'
            }
          });
        }
      });

      this.setData({
        routes: routes,
        markers: markers,
        loading: false
      });
    } catch (err) {
      console.error('loadRoutes err', err);
      this.setData({ loading: false });
    }
  },

  // 点击marker
  onMarkerTap(e) {
    const markerId = e.markerId;
    const route = this.data.routes[markerId];
    if (route) {
      const formatted = {
        _id: route._id,
        title: route.title,
        cover: imageUtil.resolveImageUrl((route.cover_images && route.cover_images[0]) || ''),
        distance: util.formatDistance(route.distance),
        difficulty: route.difficulty,
        rating: route.stats ? route.stats.rating : (route.rating || 0),
        diffClass: util.difficultyClass(route.difficulty)
      };
      this.setData({ selectedRoute: formatted });
    }
  },

  // 点击地图隐藏选中卡片
  onMapTap() {
    if (this.data.selectedRoute) {
      this.setData({ selectedRoute: null });
    }
  },

  // 点击选中卡片→跳转详情
  onSelectedRouteTap() {
    if (this.data.selectedRoute) {
      util.navigateTo('/pages/route-detail/route-detail?id=' + this.data.selectedRoute._id);
    }
  },

  // 筛选
  onFilterTap() {
    this.setData({ showFilter: !this.data.showFilter });
  },

  onDifficultyChange(e) {
    const val = e.currentTarget.dataset.val;
    this.setData({
      filterDifficulty: val === '全部' ? '' : val,
      showFilter: false
    });
    this.loadRoutes();
  }
});
