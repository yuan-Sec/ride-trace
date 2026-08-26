// utils/auth.js - 登录授权工具（自建后端版）
const request = require('./request.js');

// 确保已登录
// 注意：wx.getUserProfile 必须在用户点击事件中直接调用，不能嵌套在异步回调中
function ensureLogin() {
  const app = getApp();
  return new Promise((resolve, reject) => {
    if (app.globalData.isLogin && app.globalData.openid) {
      resolve(app.globalData.userInfo);
      return;
    }

    // 已有 token 直接恢复登录态
    const token = wx.getStorageSync('token');
    if (token) {
      app.globalData.isLogin = true;
      app.globalData.userInfo = wx.getStorageSync('userInfo') || {};
      resolve(app.globalData.userInfo);
      return;
    }

    // 先直接调用 getUserProfile（必须在点击事件的同步调用栈中）
    wx.getUserProfile({
      desc: '用于完善骑行档案',
      success: (profileRes) => {
        const userInfo = profileRes.userInfo;

        // 用户授权后，wx.login 获取 code，后端换 token
        wx.login({
          success: (loginRes) => {
            if (loginRes.code) {
              request.call('login', { code: loginRes.code })
                .then((data) => {
                  if (data.token) {
                    wx.setStorageSync('token', data.token);
                    app.globalData.openid = data.openid;
                  }
                  // 保存用户资料到后端
                  return request.call('updateUserProfile', {
                    nickname: userInfo.nickName,
                    avatar: userInfo.avatarUrl
                  });
                })
                .then(() => {
                  app.globalData.userInfo = userInfo;
                  app.globalData.isLogin = true;
                  wx.setStorageSync('userInfo', userInfo);
                  resolve(userInfo);
                })
                .catch((err) => {
                  console.error('[login] 后端登录失败:', err);
                  logout();
                  reject(err);
                });
            } else {
              reject(new Error('wx.login 未返回 code'));
            }
          },
          fail: (err) => {
            console.error('[login] wx.login 失败:', err);
            reject(err);
          }
        });
      },
      fail: (err) => {
        reject(err);
      }
    });
  });
}

// 检查登录状态
function checkLogin() {
  const userInfo = wx.getStorageSync('userInfo');
  return !!userInfo;
}

// 退出登录
function logout() {
  const app = getApp();
  wx.removeStorageSync('userInfo');
  wx.removeStorageSync('token');
  app.globalData.userInfo = null;
  app.globalData.isLogin = false;
  app.globalData.openid = null;
}

module.exports = {
  ensureLogin,
  checkLogin,
  logout
};
