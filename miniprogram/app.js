// app.js - 骑迹小程序入口（自建后端版）
const request = require('./utils/request.js');

App({
  onLaunch() {
    this.globalData.systemInfo = wx.getSystemInfoSync();
    this.checkLogin();
  },

  checkLogin() {
    const userInfo = wx.getStorageSync('userInfo');
    const token = wx.getStorageSync('token');
    if (userInfo && token) {
      this.globalData.userInfo = userInfo;
      this.globalData.isLogin = true;
    }
  },

  login() {
    return new Promise((resolve, reject) => {
      wx.login({
        success: (loginRes) => {
          if (!loginRes.code) {
            reject(new Error('wx.login 未返回 code'));
            return;
          }
          request.call('login', { code: loginRes.code })
            .then((data) => {
              this.globalData.openid = data.openid;
              if (data.token) {
                wx.setStorageSync('token', data.token);
              }
              resolve(data);
            })
            .catch(reject);
        },
        fail: reject
      });
    });
  },

  getUserProfile() {
    return new Promise((resolve, reject) => {
      wx.getUserProfile({
        desc: '用于完善骑行档案',
        success: (res) => {
          const userInfo = res.userInfo;
          // 后端认证成功后才建立登录态，避免“界面已登录但没有有效 token”。
          this.login().then(() => this.saveUserInfo(userInfo)).then(() => {
            this.globalData.userInfo = userInfo;
            this.globalData.isLogin = true;
            wx.setStorageSync('userInfo', userInfo);
            resolve(userInfo);
          }).catch(reject);
        },
        fail: (err) => reject(err)
      });
    });
  },

  saveUserInfo(userInfo) {
    return request.call('updateUserProfile', {
      nickname: userInfo.nickName,
      avatar: userInfo.avatarUrl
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
