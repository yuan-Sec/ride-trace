// utils/auth.js - 登录授权工具
const app = getApp();

// 确保已登录
// 注意：wx.getUserProfile 必须在用户点击事件中直接调用，不能嵌套在异步回调中
function ensureLogin() {
  return new Promise((resolve, reject) => {
    if (app.globalData.isLogin && app.globalData.openid) {
      resolve(app.globalData.userInfo);
      return;
    }

    // 先直接调用 getUserProfile（必须在点击事件的同步调用栈中）
    wx.getUserProfile({
      desc: '用于完善骑行档案',
      success: (profileRes) => {
        const userInfo = profileRes.userInfo;
        app.globalData.userInfo = userInfo;
        app.globalData.isLogin = true;
        wx.setStorageSync('userInfo', userInfo);

        // 用户授权后，再调用云函数 login 获取 openid
        wx.cloud.callFunction({
          name: 'login',
          success: (loginRes) => {
            if (loginRes.result && loginRes.result.code === 0) {
              app.globalData.openid = loginRes.result.data.openid;
            }
            // 保存用户资料到云端
            wx.cloud.callFunction({
              name: 'updateUserProfile',
              data: {
                nickname: userInfo.nickName,
                avatar: userInfo.avatarUrl
              }
            });
            resolve(userInfo);
          },
          fail: (err) => {
            console.error('[login] 云函数登录失败:', err);
            // 即使云函数失败，用户资料已在本地，仍算登录成功
            resolve(userInfo);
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
  wx.removeStorageSync('userInfo');
  app.globalData.userInfo = null;
  app.globalData.isLogin = false;
  app.globalData.openid = null;
}

module.exports = {
  ensureLogin,
  checkLogin,
  logout
};
