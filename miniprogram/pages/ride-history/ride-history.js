const util = require('../../utils/util.js');

const HISTORY_KEY = 'localRideHistory';

Page({
  data: { rides: [] },

  onShow() {
    this.loadRides();
  },

  loadRides() {
    const rides = (wx.getStorageSync(HISTORY_KEY) || []).map(ride => ({
      ...ride,
      dateText: util.formatDate(ride.createdAt),
      distanceText: Number(ride.distanceKm || 0).toFixed(2),
      averageSpeedText: Number(ride.averageSpeed || 0).toFixed(1),
      durationText: this.formatDuration(ride.durationSeconds),
      pointCount: Array.isArray(ride.path) ? ride.path.length : 0
    }));
    this.setData({ rides });
  },

  publishRide(e) {
    const ride = this.data.rides.find(item => item.id === e.currentTarget.dataset.id);
    if (!ride || !Array.isArray(ride.path) || ride.path.length < 2) {
      util.showToast('轨迹数据不可用');
      return;
    }
    const first = ride.path[0];
    const last = ride.path[ride.path.length - 1];
    wx.setStorageSync('publishRouteDraft', {
      path: ride.path.map(point => ({ lat: point.lat, lng: point.lng })),
      distance: Number(ride.distanceKm.toFixed(2)),
      start_point: { name: '记录起点', lat: first.lat, lng: first.lng },
      end_point: { name: '记录终点', lat: last.lat, lng: last.lng }
    });
    wx.navigateTo({ url: '/pages/publish-route/publish-route' });
  },

  deleteRide(e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: '删除本机记录',
      content: '删除后无法恢复，已发布到服务器的路线不受影响。',
      confirmText: '删除',
      confirmColor: '#D32F2F',
      success: (res) => {
        if (!res.confirm) return;
        const rides = (wx.getStorageSync(HISTORY_KEY) || []).filter(ride => ride.id !== id);
        wx.setStorageSync(HISTORY_KEY, rides);
        this.loadRides();
        util.showToast('记录已删除', 'success');
      }
    });
  },

  startRide() {
    wx.switchTab({ url: '/pages/ride-record/ride-record' });
  },

  formatDuration(totalSeconds) {
    const seconds = Math.max(0, Number(totalSeconds) || 0);
    const hours = Math.floor(seconds / 3600);
    const minutes = String(Math.floor(seconds / 60) % 60).padStart(2, '0');
    const remainingSeconds = String(seconds % 60).padStart(2, '0');
    return `${hours}:${minutes}:${remainingSeconds}`;
  }
});
