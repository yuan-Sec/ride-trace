// pages/profile/profile.js - 个人中心
const app = getApp();
const request = require('../../utils/request.js');
const util = require('../../utils/util.js');
const auth = require('../../utils/auth.js');
const imageUtil = require('../../utils/image.js');

Page({
  data: {
    isLogin: false,
    userInfo: null,
    openid: null,
    // 骑行统计
    stats: {
      total_distance: 0,
      ride_days: 0,
      route_count: 0,
      checkin_count: 0,
      favorite_count: 0
    },
    // 头部背景用的默认数据
    nickname: '未登录',
    avatar: '',
    bio: '',
    tags: [],
    bike: '',
    localRideCount: 0
  },

  onShow() {
    const localRides = wx.getStorageSync('localRideHistory') || [];
    this.setData({ localRideCount: localRides.length });
    // 每次显示刷新登录状态
    const isLogin = app.globalData.isLogin;
    if (isLogin) {
      this.setData({
        isLogin: true,
        userInfo: app.globalData.userInfo,
        nickname: app.globalData.userInfo ? app.globalData.userInfo.nickName : '骑友',
        avatar: app.globalData.userInfo ? app.globalData.userInfo.avatarUrl : ''
      });
      this.loadProfile();
    } else {
      this.setData({
        isLogin: false,
        nickname: '未登录',
        avatar: ''
      });
    }
  },

  // 静默登录获取openid（wx.login 取 code 后调后端换 token）
  async doLogin() {
    try {
      const code = await new Promise((resolve, reject) => {
        wx.login({
          success: (r) => r.code ? resolve(r.code) : reject(new Error('wx.login 未返回 code')),
          fail: reject
        });
      });
      const data = await request.call('login', { code });
      if (data.token) {
        wx.setStorageSync('token', data.token);
      }
      app.globalData.openid = data.openid;
      this.loadProfile();
    } catch (e) {
      console.log('login fail', e);
    }
  },

  // 加载用户资料
  async loadProfile() {
    try {
      const data = await request.call('getUserProfile', {});
      const user = data || {};
      this.setData({
        nickname: user.nickname || this.data.nickname,
        avatar: imageUtil.resolveImageUrl(user.avatar || this.data.avatar),
        bio: user.bio || '',
        tags: user.tags || [],
        bike: user.bike || '',
        stats: user.stats || this.data.stats
      });
    } catch (e) {
      console.log('profile load fail', e);
    }
  },

  // 登录 - 必须在tap事件中直接调用wx.getUserProfile
  async onLoginTap() {
    if (this.data.isLogin) return;
    try {
      // ensureLogin 会在当前点击调用栈中立即发起 wx.getUserProfile。
      const userInfo = await auth.ensureLogin();
      this.setData({
        isLogin: true,
        userInfo,
        nickname: userInfo.nickName || '骑友',
        avatar: userInfo.avatarUrl || ''
      });
      await this.loadProfile();
    } catch (err) {
      console.log('login fail', err);
      util.showToast('登录未完成，请重试');
    }
  },

  // 跳转到我的路线
  onMyRoutes() {
    if (!this.checkLogin()) return;
    util.navigateTo('/pages/my-routes/my-routes');
  },

  onRideHistory() {
    util.navigateTo('/pages/ride-history/ride-history');
  },

  onMyCheckins() {
    if (!this.checkLogin()) return;
    util.navigateTo('/pages/my-checkins/my-checkins');
  },

  onMyFavorites() {
    if (!this.checkLogin()) return;
    util.navigateTo('/pages/my-favorites/my-favorites');
  },

  // 设置
  onSettings() {
    util.navigateTo('/pages/settings/settings');
  },

  // 意见反馈
  onFeedback() {
    wx.navigateTo({ url: '/pages/settings/settings?tab=feedback' });
  },

  checkLogin() {
    if (!this.data.isLogin) {
      util.showToast('请先登录');
      this.onLoginTap();
      return false;
    }
    return true;
  }
});
