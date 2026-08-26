// pages/publish-route/publish-route.js - 发布路线
const app = getApp();
const request = require('../../utils/request.js');
const util = require('../../utils/util.js');
const imageUtil = require('../../utils/image.js');
const auth = require('../../utils/auth.js');
const config = require('../../config/config.js');

Page({
  data: {
    form: {
      title: '',
      description: '',
      cover_images: [],
      start_point: { name: '', lat: '', lng: '' },
      end_point: { name: '', lat: '', lng: '' },
      waypoints: [],
      path: [],
      distance: '',
      difficulty: '',
      best_seasons: [],
      road_condition: '',
      scenic_spots: []
    },
    markers: [],
    polyline: [],
    mapCenter: { latitude: 34.3416, longitude: 108.9398 },
    submitting: false,
    difficultyList: config.DIFFICULTY_LEVELS,
    seasonList: [
      { value: '春', selected: false },
      { value: '夏', selected: false },
      { value: '秋', selected: false },
      { value: '冬', selected: false }
    ],
    maxWaypoints: config.ROUTE.MAX_WAYPOINTS,
    maxScenicSpots: config.ROUTE.MAX_SCENIC_SPOTS,
    showWaypointPopup: false,
    waypointForm: { name: '', lat: '', lng: '' },
    showScenicPopup: false,
    scenicForm: { name: '', description: '' }
  },

  onLoad() {
    const draft = wx.getStorageSync('publishRouteDraft');
    if (!draft || !Array.isArray(draft.path) || draft.path.length < 2) return;
    const path = draft.path;
    const start = path[0];
    const end = path[path.length - 1];
    this.setData({
      'form.path': path,
      'form.distance': draft.distance || '',
      'form.start_point': draft.start_point || { name: '记录起点', lat: start.lat, lng: start.lng },
      'form.end_point': draft.end_point || { name: '记录终点', lat: end.lat, lng: end.lng },
      markers: this.buildPathMarkers(path),
      polyline: this.buildPolyline(path),
      mapCenter: map.getCenter(path)
    });
    wx.removeStorageSync('publishRouteDraft');
    util.showToast('已导入骑行轨迹', 'success');
  },

  buildPathMarkers(path) {
    if (!path.length) return [];
    const points = [path[0]];
    if (path.length > 1) points.push(path[path.length - 1]);
    return points.map((p, i) => ({
      id: i,
      latitude: p.lat,
      longitude: p.lng,
      width: 28,
      height: 28
    }));
  },

  buildPolyline(path) {
    return path.length >= 2 ? [{
      points: path.map(p => ({ latitude: p.lat, longitude: p.lng })),
      color: '#FF6B35',
      width: 6,
      arrowLine: true
    }] : [];
  },

  // ==================== 基本信息 ====================

  onTitleInput(e) {
    this.setData({ 'form.title': e.detail.value });
  },

  onDescInput(e) {
    this.setData({ 'form.description': e.detail.value });
  },

  async chooseCoverImage() {
    const remaining = 9 - this.data.form.cover_images.length;
    if (remaining <= 0) {
      util.showToast('最多上传9张图片');
      return;
    }
    try {
      const tempFiles = await imageUtil.chooseImage(remaining);
      const newPaths = tempFiles.map(f => f.tempFilePath);
      this.setData({
        'form.cover_images': this.data.form.cover_images.concat(newPaths)
      });
    } catch (err) {
      if (err && err.errMsg && err.errMsg.indexOf('cancel') === -1) {
        console.error('选择图片失败:', err);
      }
    }
  },

  previewCoverImage(e) {
    const index = e.currentTarget.dataset.index;
    imageUtil.previewImage(this.data.form.cover_images, this.data.form.cover_images[index]);
  },

  deleteCoverImage(e) {
    const index = e.currentTarget.dataset.index;
    const images = this.data.form.cover_images.slice();
    images.splice(index, 1);
    this.setData({ 'form.cover_images': images });
  },

  // ==================== 路线规划 ====================

  onStartNameInput(e) {
    this.setData({ 'form.start_point.name': e.detail.value });
  },

  onStartLatInput(e) {
    this.setData({ 'form.start_point.lat': e.detail.value });
  },

  onStartLngInput(e) {
    this.setData({ 'form.start_point.lng': e.detail.value });
  },

  chooseStartLocation() {
    this.chooseRouteLocation('start_point');
  },

  onEndNameInput(e) {
    this.setData({ 'form.end_point.name': e.detail.value });
  },

  onEndLatInput(e) {
    this.setData({ 'form.end_point.lat': e.detail.value });
  },

  onEndLngInput(e) {
    this.setData({ 'form.end_point.lng': e.detail.value });
  },

  chooseEndLocation() {
    this.chooseRouteLocation('end_point');
  },

  chooseRouteLocation(field) {
    wx.chooseLocation({
      latitude: this.data.mapCenter.latitude,
      longitude: this.data.mapCenter.longitude,
      success: (res) => {
        const point = {
          name: res.name || res.address || (field === 'start_point' ? '起点' : '终点'),
          lat: res.latitude,
          lng: res.longitude
        };
        this.setData({
          [`form.${field}`]: point,
          mapCenter: { latitude: res.latitude, longitude: res.longitude }
        });
      },
      fail: (err) => {
        if (!err || !err.errMsg || err.errMsg.indexOf('cancel') === -1) {
          util.showToast('地图选点失败，请检查定位权限');
        }
      }
    });
  },

  openWaypointPopup() {
    if (this.data.form.waypoints.length >= this.data.maxWaypoints) {
      util.showToast('最多添加' + this.data.maxWaypoints + '个途经点');
      return;
    }
    this.setData({
      showWaypointPopup: true,
      waypointForm: { name: '', lat: '', lng: '' }
    });
  },

  closeWaypointPopup() {
    this.setData({ showWaypointPopup: false });
  },

  onWaypointNameInput(e) {
    this.setData({ 'waypointForm.name': e.detail.value });
  },

  onWaypointLatInput(e) {
    this.setData({ 'waypointForm.lat': e.detail.value });
  },

  onWaypointLngInput(e) {
    this.setData({ 'waypointForm.lng': e.detail.value });
  },

  confirmWaypoint() {
    const wf = this.data.waypointForm;
    if (!wf.name.trim()) {
      util.showToast('请输入途经点名称');
      return;
    }
    const waypoints = this.data.form.waypoints.slice();
    waypoints.push({
      name: wf.name.trim(),
      lat: wf.lat,
      lng: wf.lng
    });
    this.setData({
      'form.waypoints': waypoints,
      showWaypointPopup: false
    });
  },

  deleteWaypoint(e) {
    const index = e.currentTarget.dataset.index;
    const waypoints = this.data.form.waypoints.slice();
    waypoints.splice(index, 1);
    this.setData({ 'form.waypoints': waypoints });
  },

  onMapTap(e) {
    const lat = e.detail.latitude;
    const lng = e.detail.longitude;
    if (!lat || !lng) return;

    const path = this.data.form.path.slice();
    path.push({ lat, lng });

    const markers = path.map((p, i) => ({
      id: i,
      latitude: p.lat,
      longitude: p.lng,
      width: 24,
      height: 24
    }));

    let polyline = [];
    if (path.length >= 2) {
      polyline = [{
        points: path.map(p => ({ latitude: p.lat, longitude: p.lng })),
        color: '#FF6B35',
        width: 6,
        arrowLine: true
      }];
    }

    this.setData({
      'form.path': path,
      markers,
      polyline
    });
  },

  clearPath() {
    if (this.data.form.path.length === 0) {
      util.showToast('暂无路径点');
      return;
    }
    this.setData({
      'form.path': [],
      markers: [],
      polyline: []
    });
  },

  useDirectPath() {
    const sp = this.data.form.start_point;
    const ep = this.data.form.end_point;
    if (!sp.lat || !sp.lng || !ep.lat || !ep.lng) {
      util.showToast('请先填写起点和终点的经纬度');
      return;
    }

    const path = [
      { lat: parseFloat(sp.lat), lng: parseFloat(sp.lng) },
      { lat: parseFloat(ep.lat), lng: parseFloat(ep.lng) }
    ];

    const markers = path.map((p, i) => ({
      id: i,
      latitude: p.lat,
      longitude: p.lng,
      width: 28,
      height: 28
    }));

    const polyline = [{
      points: path.map(p => ({ latitude: p.lat, longitude: p.lng })),
      color: '#FF6B35',
      width: 6,
      arrowLine: true
    }];

    this.setData({
      'form.path': path,
      markers,
      polyline,
      mapCenter: {
        latitude: (path[0].lat + path[1].lat) / 2,
        longitude: (path[0].lng + path[1].lng) / 2
      }
    });
  },

  // ==================== 路线信息 ====================

  onDistanceInput(e) {
    this.setData({ 'form.distance': e.detail.value });
  },

  onDifficultyChange(e) {
    const value = e.currentTarget.dataset.value;
    this.setData({ 'form.difficulty': value });
  },

  onSeasonToggle(e) {
    const index = e.currentTarget.dataset.index;
    const seasonList = this.data.seasonList.slice();
    seasonList[index] = Object.assign({}, seasonList[index], {
      selected: !seasonList[index].selected
    });
    const best_seasons = seasonList.filter(s => s.selected).map(s => s.value);
    this.setData({
      seasonList,
      'form.best_seasons': best_seasons
    });
  },

  onRoadConditionInput(e) {
    this.setData({ 'form.road_condition': e.detail.value });
  },

  // ==================== 风景点 ====================

  openScenicPopup() {
    if (this.data.form.scenic_spots.length >= this.data.maxScenicSpots) {
      util.showToast('最多添加' + this.data.maxScenicSpots + '个风景点');
      return;
    }
    this.setData({
      showScenicPopup: true,
      scenicForm: { name: '', description: '' }
    });
  },

  closeScenicPopup() {
    this.setData({ showScenicPopup: false });
  },

  onScenicNameInput(e) {
    this.setData({ 'scenicForm.name': e.detail.value });
  },

  onScenicDescInput(e) {
    this.setData({ 'scenicForm.description': e.detail.value });
  },

  confirmScenicSpot() {
    const sf = this.data.scenicForm;
    if (!sf.name.trim()) {
      util.showToast('请输入风景点名称');
      return;
    }
    const spots = this.data.form.scenic_spots.slice();
    spots.push({
      name: sf.name.trim(),
      description: sf.description.trim()
    });
    this.setData({
      'form.scenic_spots': spots,
      showScenicPopup: false
    });
  },

  deleteScenicSpot(e) {
    const index = e.currentTarget.dataset.index;
    const spots = this.data.form.scenic_spots.slice();
    spots.splice(index, 1);
    this.setData({ 'form.scenic_spots': spots });
  },

  // ==================== 提交 ====================

  async submitRoute() {
    if (this.data.submitting) return;

    const form = this.data.form;

    if (!form.title.trim()) {
      util.showToast('请输入路线名称');
      return;
    }
    if (form.cover_images.length === 0) {
      util.showToast('请至少上传一张封面图');
      return;
    }
    if (!form.start_point.name.trim()) {
      util.showToast('请输入起点名称');
      return;
    }
    if (!form.end_point.name.trim()) {
      util.showToast('请输入终点名称');
      return;
    }
    if (!form.difficulty) {
      util.showToast('请选择难度等级');
      return;
    }

    this.setData({ submitting: true });

    try {
      await auth.ensureLogin();

      util.showLoading('上传图片中...');
      const fileIDs = await imageUtil.uploadImages(form.cover_images, 'routes');
      util.hideLoading();

      const submitData = {
        title: form.title.trim(),
        description: form.description.trim(),
        cover_images: fileIDs,
        start_point: {
          name: form.start_point.name.trim(),
          lat: parseFloat(form.start_point.lat) || 0,
          lng: parseFloat(form.start_point.lng) || 0
        },
        end_point: {
          name: form.end_point.name.trim(),
          lat: parseFloat(form.end_point.lat) || 0,
          lng: parseFloat(form.end_point.lng) || 0
        },
        waypoints: form.waypoints.map(w => ({
          name: w.name,
          lat: parseFloat(w.lat) || 0,
          lng: parseFloat(w.lng) || 0
        })),
        path: form.path,
        distance: parseFloat(form.distance) || 0,
        difficulty: form.difficulty,
        best_seasons: form.best_seasons,
        road_condition: form.road_condition.trim(),
        scenic_spots: form.scenic_spots
      };

      await request.call('publishRoute', submitData, {
        showLoading: true,
        loadingText: '发布中...'
      });

      util.showToast('发布成功', 'success');

      app.globalData.needsRefresh = true;
      const pages = getCurrentPages();
      for (var i = 0; i < pages.length; i++) {
        if (pages[i].route === 'pages/index/index') {
          pages[i].setData({ needsRefresh: true });
          break;
        }
      }

      setTimeout(() => {
        wx.navigateBack();
      }, 1500);

    } catch (err) {
      console.error('发布失败:', err);
      if (err && err.errMsg && err.errMsg.indexOf('getUserProfile:fail') > -1) {
        util.showToast('需要授权才能发布');
      } else {
        util.showToast('发布失败，请重试');
      }
    } finally {
      this.setData({ submitting: false });
    }
  }
});
