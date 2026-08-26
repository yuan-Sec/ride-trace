// utils/request.js - 后端 API 请求封装（原云函数调用）
const config = require('../config/config.js');
const util = require('./util.js');

// 云函数名 -> HTTP 接口映射
const PATH_MAP = {
  login: '/api/auth/login',
  getUserProfile: '/api/user/profile',
  updateUserProfile: '/api/user/profile',
  getRoutes: '/api/routes',
  getRouteDetail: '/api/routes/:id',
  publishRoute: '/api/routes',
  getMyRoutes: '/api/user/routes',
  getMyCheckins: '/api/user/checkins',
  getRouteCheckins: '/api/routes/:id/checkins',
  getMyFavorites: '/api/user/favorites',
  publishCheckin: '/api/checkins',
  toggleFavorite: '/api/favorites/toggle',
  submitFeedback: '/api/feedback',
  reportContent: '/api/reports',
  blockUser: '/api/users/block',
  deleteAccount: '/api/account'
};

// 各接口 HTTP 方法
const METHOD_MAP = {
  login: 'POST',
  getUserProfile: 'GET',
  updateUserProfile: 'POST',
  getRoutes: 'GET',
  getRouteDetail: 'GET',
  publishRoute: 'POST',
  getMyRoutes: 'GET',
  getMyCheckins: 'GET',
  getRouteCheckins: 'GET',
  getMyFavorites: 'GET',
  publishCheckin: 'POST',
  toggleFavorite: 'POST',
  submitFeedback: 'POST',
  reportContent: 'POST',
  blockUser: 'POST',
  deleteAccount: 'DELETE'
};

function getToken() {
  return wx.getStorageSync('token') || '';
}

// 构建完整 URL（处理路径参数如 :id）
function buildUrl(name, data) {
  let path = PATH_MAP[name];
  if (!path) {
    throw new Error(`未知接口: ${name}`);
  }
  // 替换路径参数
  if (path.includes(':id') && data && data.route_id) {
    path = path.replace(':id', encodeURIComponent(String(data.route_id)));
  }
  // GET 请求拼接 query（移除已用于路径的参数）
  if (METHOD_MAP[name] === 'GET' && data) {
    const query = [];
    for (const key in data) {
      if (key === 'route_id') continue;
      const v = data[key];
      if (v === undefined || v === null || v === '') continue;
      if (typeof v === 'object') {
        query.push(`${key}=${encodeURIComponent(JSON.stringify(v))}`);
      } else {
        query.push(`${key}=${encodeURIComponent(v)}`);
      }
    }
    if (query.length > 0) {
      path += (path.indexOf('?') >= 0 ? '&' : '?') + query.join('&');
    }
  }
  // 拼接 API_BASE 为完整 URL（wx.request 需要绝对地址）
  return config.getApiBase() + path;
}

function resetLoginState() {
  wx.removeStorageSync('token');
  const app = getApp();
  if (app && app.globalData) {
    app.globalData.isLogin = false;
    app.globalData.openid = null;
  }
}

// 统一调用后端 API（保持原云函数调用签名）
function call(name, data, options) {
  return new Promise((resolve, reject) => {
    if (options && options.showLoading) {
      util.showLoading(options.loadingText);
    }

    const url = buildUrl(name, data);
    const method = METHOD_MAP[name] || 'POST';
    // POST 请求直接以 data 作为 body（路径参数 route_id 已在 buildUrl 中用于 URL 且 GET 已剥离）
    const body = data || {};

    wx.request({
      url,
      method,
      data: method === 'GET' ? undefined : body,
      header: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + getToken()
      },
      success: (res) => {
        // HTTP 401 → 登录失效
        if (res.statusCode === 401) {
          resetLoginState();
          const msg = '登录已过期，请重新登录';
          if (options && options.showError !== false) {
            util.showToast(msg);
          }
          reject(new Error(msg));
          return;
        }
        const result = res.data;
        if (res.statusCode < 200 || res.statusCode >= 300) {
          const msg = (result && result.message) || `请求失败（${res.statusCode}）`;
          if (options && options.showError !== false) {
            util.showToast(msg);
          }
          const error = new Error(msg);
          error.statusCode = res.statusCode;
          reject(error);
          return;
        }
        if (result && result.code === 0) {
          resolve(result.data);
        } else {
          const msg = (result && result.message) || '请求失败';
          if (options && options.showError !== false) {
            util.showToast(msg);
          }
          reject(new Error(msg));
        }
      },
      fail: (err) => {
        console.error(`[API:${name}]`, err);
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

// 分页请求（保持兼容）
async function callPaged(name, data, options) {
  try {
    return await call(name, data, options);
  } catch (err) {
    throw err;
  }
}

module.exports = {
  call,
  callPaged,
  buildUrl,
  get API_BASE() {
    return config.getApiBase();
  }
};
