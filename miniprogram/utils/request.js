// utils/request.js - 云函数请求封装
const util = require('./util.js');

// 统一调用云函数
function call(name, data, options) {
  return new Promise((resolve, reject) => {
    if (options && options.showLoading) {
      util.showLoading(options.loadingText);
    }

    wx.cloud.callFunction({
      name: name,
      data: data || {},
      success: (res) => {
        if (res.result && res.result.code === 0) {
          resolve(res.result.data);
        } else {
          const msg = (res.result && res.result.message) || '请求失败';
          if (options && options.showError !== false) {
            util.showToast(msg);
          }
          reject(new Error(msg));
        }
      },
      fail: (err) => {
        console.error(`[云函数:${name}]`, err);
        if (options && options.showError !== false) {
          util.showToast('网络异常，请稍后重试');
        }
        reject(err);
      },
      complete: () => {
        if (options && options.showLoading) {
          util.hideLoading();
        }
      }
    });
  });
}

// 分页请求
async function callPaged(name, data, options) {
  try {
    const result = await call(name, data, options);
    return result;
  } catch (err) {
    throw err;
  }
}

module.exports = {
  call,
  callPaged
};
