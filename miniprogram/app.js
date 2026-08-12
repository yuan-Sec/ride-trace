// app.js - 骑迹小程序入口
App({
  onLaunch() {
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
    } else {
      wx.cloud.init({
        env: require('./config/config.js').CLOUD_ENV || 'your-env-id',
        traceUser: true,
      });
    }
    this.globalData.systemInfo = wx.getSystemInfoSync();
    this.checkLogin();
  },

  checkLogin() {
    const userInfo = wx.getStorageSync('userInfo');
    if (userInfo) {
      this.globalData.userInfo = userInfo;
      this.globalData.isLogin = true;
    }
  },

  login() {
    return new Promise((resolve, reject) => {
      wx.cloud.callFunction({
        name: 'login',
        success: res => {
          this.globalData.openid = res.result.data.openid;
          resolve(res);
        },
        fail: err => {
          console.error('[login] 登录失败:', err);
          reject(err);
        }
      });
    });
  },

  getUserProfile() {
    return new Promise((resolve, reject) => {
      wx.getUserProfile({
        desc: '用于完善骑行档案',
        success: (res) => {
          const userInfo = res.userInfo;
          this.globalData.userInfo = userInfo;
          this.globalData.isLogin = true;
          wx.setStorageSync('userInfo', userInfo);
          this.saveUserInfo(userInfo);
          resolve(userInfo);
        },
        fail: (err) => reject(err)
      });
    });
  },

  saveUserInfo(userInfo) {
    wx.cloud.callFunction({
      name: 'updateUserProfile',
      data: {
        nickname: userInfo.nickName,
        avatar: userInfo.avatarUrl
      }
    });
  },

  ensureLogin() {
    return new Promise((resolve, reject) => {
      if (this.globalData.isLogin) {
        resolve(this.globalData.userInfo);
      } else {
        this.getUserProfile().then(resolve).catch(reject);
      }
    });
  },

  globalData: {
    userInfo: null,
    openid: null,
    isLogin: false,
    systemInfo: null
  }
});
