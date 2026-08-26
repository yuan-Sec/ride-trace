const mapUtil = require('../../utils/map.js');
const util = require('../../utils/util.js');

const ACTIVE_RIDE_KEY = 'activeRideDraft';
const PUBLISH_DRAFT_KEY = 'publishRouteDraft';
const RIDE_HISTORY_KEY = 'localRideHistory';
const MAX_ACCURACY_METERS = 80;
const MIN_POINT_DISTANCE_METERS = 5;
const MAX_REASONABLE_SPEED_MPS = 60;

Page({
  data: {
    status: 'idle',
    latitude: 34.3416,
    longitude: 108.9398,
    path: [],
    polyline: [],
    distanceKm: 0,
    distanceText: '0.00',
    durationSeconds: 0,
    durationText: '0:00:00',
    currentSpeed: 0,
    currentSpeedText: '0.0',
    averageSpeed: 0,
    averageSpeedText: '0.0',
    accuracy: 0,
    gpsMessage: '等待开始',
    completed: false
  },

  onLoad() {
    this.restoreDraft();
    this.locateOnce();
  },

  onHide() {
    this.saveDraft(true);
  },

  onUnload() {
    this.detachLocationListener();
    this.stopTimer();
    this.saveDraft(true);
  },

  locateOnce() {
    wx.getLocation({
      type: 'gcj02',
      success: (res) => this.setData({ latitude: res.latitude, longitude: res.longitude })
    });
  },

  restoreDraft() {
    const draft = wx.getStorageSync(ACTIVE_RIDE_KEY);
    if (!draft || !Array.isArray(draft.path) || draft.path.length === 0) return;
    wx.showModal({
      title: '发现未完成骑行',
      content: '是否恢复上次保存的轨迹？',
      confirmText: '恢复',
      cancelText: '丢弃',
      success: (res) => {
        if (!res.confirm) {
          wx.removeStorageSync(ACTIVE_RIDE_KEY);
          return;
        }
        const path = draft.path;
        const last = path[path.length - 1];
        this.accumulatedMs = Number(draft.elapsedMs) || 0;
        this.setData({
          status: 'paused',
          path,
          polyline: this.buildPolyline(path),
          latitude: last.lat,
          longitude: last.lng,
          distanceKm: Number(draft.distanceKm) || mapUtil.getPathDistance(path),
          distanceText: (Number(draft.distanceKm) || mapUtil.getPathDistance(path)).toFixed(2),
          durationSeconds: Math.floor(this.accumulatedMs / 1000),
          durationText: this.formatDuration(Math.floor(this.accumulatedMs / 1000)),
          gpsMessage: '轨迹已恢复，请继续骑行'
        });
      }
    });
  },

  async startRide() {
    if (this.data.status !== 'idle') return;
    try {
      const location = await this.getCurrentLocation();
      this.accumulatedMs = 0;
      this.activeStartedAt = Date.now();
      const firstPoint = this.toTrackPoint(location);
      this.setData({
        status: 'recording',
        completed: false,
        path: [firstPoint],
        polyline: [],
        latitude: firstPoint.lat,
        longitude: firstPoint.lng,
        distanceKm: 0,
        distanceText: '0.00',
        durationSeconds: 0,
        durationText: '0:00:00',
        currentSpeed: 0,
        currentSpeedText: '0.0',
        averageSpeed: 0,
        averageSpeedText: '0.0',
        accuracy: Math.round(firstPoint.accuracy || 0),
        gpsMessage: '正在记录'
      });
      await this.startLocationUpdates();
      this.startTimer();
      wx.setKeepScreenOn({ keepScreenOn: true });
      this.saveDraft(true);
    } catch (err) {
      console.error('start ride fail', err);
      this.setData({ status: 'idle', path: [], gpsMessage: '等待开始' });
      util.showToast('无法开始，请检查定位权限');
    }
  },

  async resumeRide() {
    if (this.data.status !== 'paused') return;
    try {
      this.activeStartedAt = Date.now();
      this.setData({ status: 'recording', gpsMessage: '正在记录' });
      await this.startLocationUpdates();
      this.startTimer();
      wx.setKeepScreenOn({ keepScreenOn: true });
      this.saveDraft(true);
    } catch (err) {
      this.setData({ status: 'paused' });
      util.showToast('无法继续，请检查定位权限');
    }
  },

  pauseRide() {
    if (this.data.status !== 'recording') return;
    this.accumulatedMs = this.getElapsedMs();
    this.activeStartedAt = 0;
    this.stopLocationUpdates();
    this.stopTimer();
    wx.setKeepScreenOn({ keepScreenOn: false });
    this.setData({
      status: 'paused',
      durationSeconds: Math.floor(this.accumulatedMs / 1000),
      durationText: this.formatDuration(Math.floor(this.accumulatedMs / 1000)),
      currentSpeed: 0,
      currentSpeedText: '0.0',
      gpsMessage: '已暂停'
    });
    this.saveDraft(true);
  },

  finishRide() {
    if (this.data.status !== 'recording' && this.data.status !== 'paused') return;
    wx.showModal({
      title: '完成骑行',
      content: '结束记录并保存这次轨迹？',
      confirmText: '完成',
      success: (res) => {
        if (!res.confirm) return;
        if (this.data.status === 'recording') {
          this.accumulatedMs = this.getElapsedMs();
        }
        this.stopLocationUpdates();
        this.stopTimer();
        wx.setKeepScreenOn({ keepScreenOn: false });
        const path = mapUtil.simplifyPath(this.data.path, 8);
        if (path.length < 2) {
          this.setData({ status: 'paused', gpsMessage: '有效轨迹点不足，请继续记录' });
          this.saveDraft(true);
          util.showToast('有效轨迹点不足');
          return;
        }
        const distanceKm = mapUtil.getPathDistance(path);
        const durationSeconds = Math.floor((this.accumulatedMs || 0) / 1000);
        const averageSpeed = durationSeconds > 0 ? distanceKm / (durationSeconds / 3600) : 0;
        const completedRide = {
          id: `local_${Date.now()}`,
          createdAt: new Date().toISOString(),
          durationSeconds,
          distanceKm,
          averageSpeed,
          path
        };
        this.saveHistory(completedRide);
        wx.removeStorageSync(ACTIVE_RIDE_KEY);
        this.setData({
          status: 'completed',
          completed: true,
          path,
          polyline: this.buildPolyline(path),
          distanceKm,
          distanceText: distanceKm.toFixed(2),
          durationSeconds,
          durationText: this.formatDuration(durationSeconds),
          averageSpeed,
          averageSpeedText: averageSpeed.toFixed(1),
          currentSpeed: 0,
          currentSpeedText: '0.0',
          gpsMessage: '骑行已完成'
        });
        util.showToast('轨迹已保存在本机', 'success');
      }
    });
  },

  discardRide() {
    if (this.data.status === 'idle') return;
    wx.showModal({
      title: '放弃记录',
      content: '当前未发布的轨迹将被清除。',
      confirmText: '确认放弃',
      confirmColor: '#D32F2F',
      success: (res) => {
        if (!res.confirm) return;
        this.stopLocationUpdates();
        this.stopTimer();
        wx.setKeepScreenOn({ keepScreenOn: false });
        wx.removeStorageSync(ACTIVE_RIDE_KEY);
        this.accumulatedMs = 0;
        this.activeStartedAt = 0;
        this.setData({
          status: 'idle',
          completed: false,
          path: [],
          polyline: [],
          distanceKm: 0,
          distanceText: '0.00',
          durationSeconds: 0,
          durationText: '0:00:00',
          currentSpeed: 0,
          currentSpeedText: '0.0',
          averageSpeed: 0,
          averageSpeedText: '0.0',
          accuracy: 0,
          gpsMessage: '等待开始'
        });
      }
    });
  },

  publishRide() {
    if (!this.data.completed || this.data.path.length < 2) return;
    const first = this.data.path[0];
    const last = this.data.path[this.data.path.length - 1];
    wx.setStorageSync(PUBLISH_DRAFT_KEY, {
      path: this.data.path.map(p => ({ lat: p.lat, lng: p.lng })),
      distance: Number(this.data.distanceKm.toFixed(2)),
      start_point: { name: '记录起点', lat: first.lat, lng: first.lng },
      end_point: { name: '记录终点', lat: last.lat, lng: last.lng }
    });
    wx.navigateTo({ url: '/pages/publish-route/publish-route' });
  },

  openPublishRoute() {
    wx.navigateTo({ url: '/pages/publish-route/publish-route' });
  },

  getCurrentLocation() {
    return new Promise((resolve, reject) => {
      wx.getLocation({ type: 'gcj02', isHighAccuracy: true, success: resolve, fail: reject });
    });
  },

  startLocationUpdates() {
    return new Promise((resolve, reject) => {
      wx.startLocationUpdate({
        type: 'gcj02',
        success: () => {
          this.attachLocationListener();
          resolve();
        },
        fail: reject
      });
    });
  },

  stopLocationUpdates() {
    this.detachLocationListener();
    wx.stopLocationUpdate({ fail: () => {} });
  },

  attachLocationListener() {
    this.detachLocationListener();
    this.locationHandler = (location) => this.acceptLocation(location);
    wx.onLocationChange(this.locationHandler);
  },

  detachLocationListener() {
    if (!this.locationHandler) return;
    wx.offLocationChange(this.locationHandler);
    this.locationHandler = null;
  },

  acceptLocation(location) {
    if (this.data.status !== 'recording') return;
    const point = this.toTrackPoint(location);
    if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng)) return;
    if (point.accuracy && point.accuracy > MAX_ACCURACY_METERS) {
      this.setData({ accuracy: Math.round(point.accuracy), gpsMessage: 'GPS 信号较弱' });
      return;
    }
    const path = this.data.path.slice();
    const previous = path[path.length - 1];
    let segmentKm = 0;
    if (previous) {
      segmentKm = mapUtil.getDistance(previous.lat, previous.lng, point.lat, point.lng);
      const elapsedSeconds = Math.max(0.001, (point.timestamp - previous.timestamp) / 1000);
      const calculatedSpeed = segmentKm * 1000 / elapsedSeconds;
      if (segmentKm * 1000 < MIN_POINT_DISTANCE_METERS && elapsedSeconds < 15) return;
      if (calculatedSpeed > MAX_REASONABLE_SPEED_MPS) return;
    }
    path.push(point);
    const distanceKm = this.data.distanceKm + segmentKm;
    const durationSeconds = Math.max(1, Math.floor(this.getElapsedMs() / 1000));
    const averageSpeed = distanceKm / (durationSeconds / 3600);
    this.setData({
      path,
      polyline: this.buildPolyline(path),
      latitude: point.lat,
      longitude: point.lng,
      distanceKm,
      distanceText: distanceKm.toFixed(2),
      durationSeconds,
      durationText: this.formatDuration(durationSeconds),
      currentSpeed: Math.max(0, point.speed || 0) * 3.6,
      currentSpeedText: (Math.max(0, point.speed || 0) * 3.6).toFixed(1),
      averageSpeed,
      averageSpeedText: averageSpeed.toFixed(1),
      accuracy: Math.round(point.accuracy || 0),
      gpsMessage: '正在记录'
    });
    this.saveDraft(false);
  },

  toTrackPoint(location) {
    return {
      lat: Number(location.latitude),
      lng: Number(location.longitude),
      timestamp: Date.now(),
      accuracy: Number(location.accuracy) || 0,
      speed: Number(location.speed) >= 0 ? Number(location.speed) : 0,
      altitude: Number(location.altitude) || 0
    };
  },

  buildPolyline(path) {
    if (!path || path.length < 2) return [];
    return [{
      points: path.map(p => ({ latitude: p.lat, longitude: p.lng })),
      color: '#FF6B35',
      width: 7,
      arrowLine: false
    }];
  },

  startTimer() {
    this.stopTimer();
    this.timer = setInterval(() => {
      const durationSeconds = Math.floor(this.getElapsedMs() / 1000);
      const averageSpeed = durationSeconds > 0
        ? this.data.distanceKm / (durationSeconds / 3600) : 0;
      this.setData({
        durationSeconds,
        durationText: this.formatDuration(durationSeconds),
        averageSpeed,
        averageSpeedText: averageSpeed.toFixed(1)
      });
    }, 1000);
  },

  stopTimer() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  },

  getElapsedMs() {
    const accumulated = Number(this.accumulatedMs) || 0;
    if (this.data.status !== 'recording' || !this.activeStartedAt) return accumulated;
    return accumulated + Date.now() - this.activeStartedAt;
  },

  saveDraft(force) {
    if (this.data.status !== 'recording' && this.data.status !== 'paused') return;
    const now = Date.now();
    if (!force && this.lastDraftAt && now - this.lastDraftAt < 10000) return;
    this.lastDraftAt = now;
    wx.setStorageSync(ACTIVE_RIDE_KEY, {
      status: 'paused',
      path: this.data.path,
      distanceKm: this.data.distanceKm,
      elapsedMs: this.getElapsedMs(),
      savedAt: now
    });
  },

  saveHistory(ride) {
    const history = wx.getStorageSync(RIDE_HISTORY_KEY) || [];
    history.unshift(ride);
    wx.setStorageSync(RIDE_HISTORY_KEY, history.slice(0, 20));
  },

  formatDuration(totalSeconds) {
    const seconds = Math.max(0, Number(totalSeconds) || 0);
    const hours = Math.floor(seconds / 3600);
    const minutes = String(Math.floor(seconds / 60) % 60).padStart(2, '0');
    const remainingSeconds = String(seconds % 60).padStart(2, '0');
    return `${hours}:${minutes}:${remainingSeconds}`;
  }
});
