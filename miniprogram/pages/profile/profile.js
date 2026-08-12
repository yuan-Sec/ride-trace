// pages/profile/profile.js - 个人中心
const app = getApp();
const request = require('../../utils/request.js');
const util = require('../../utils/util.js');
const auth = require('../../utils/auth.js');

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
    bike: ''
  },

  onShow() {
    // 每次显示刷新登录状态
    const isLogin = app.globalData.isLogin;
    if (isLogin) {
      this.setData({
        isLogin: true,
        userInfo: app.globalData.userInfo,
        nickname: app.globalData.userInfo ? app.globalData.userInfo.nickName : '骑友',
        avatar: app.globalData.userInfo ? app.globalData.userInfo.avatarUrl : ''
      });
      // 确保openid
      if (!app.globalData.openid) {
        this.doLogin();
      } else {
        this.loadProfile();
      }
    } else {
      this.setData({
        isLogin: false,
        nickname: '未登录',
        avatar: ''
      });
    }
  },

  // 静默登录获取openid
  async doLogin() {
    try {
      const data = await request.call('login', {});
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
        avatar: user.avatar || this.data.avatar,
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
  onLoginTap() {
    if (this.data.isLogin) return;

    // 直接在点击事件中调用getUserProfile
    wx.getUserProfile({
      desc: '用于完善骑行档案',
      success: (profileRes) => {
        const userInfo = profileRes.userInfo;
        app.globalData.userInfo = userInfo;
        app.globalData.isLogin = true;
        wx.setStorageSync('userInfo', userInfo);

        this.setData({
          isLogin: true,
          userInfo: userInfo,
          nickname: userInfo.nickName,
          avatar: userInfo.avatarUrl
        });

        // 调用云函数login获取openid
        wx.cloud.callFunction({
          name: 'login',
          success: (loginRes) => {
            if (loginRes.result && loginRes.result.code === 0) {
              app.globalData.openid = loginRes.result.data.openid;
              this.loadProfile();
            }
          },
          fail: (err) => {
            console.log('login cloud function fail', err);
          }
        });

        // 保存用户资料到云端
        wx.cloud.callFunction({
          name: 'updateUserProfile',
          data: {
            nickname: userInfo.nickName,
            avatar: userInfo.avatarUrl
          }
        });
      },
      fail: () => {
        util.showToast('登录已取消');
      }
    });
  },

  // 跳转到我的路线
  onMyRoutes() {
    if (!this.checkLogin()) return;
    util.navigateTo('/pages/my-routes/my-routes');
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
