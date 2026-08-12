// utils/util.js - 通用工具函数

function formatTime(date) {
  if (!date) return '';
  if (typeof date === 'string' || typeof date === 'number') {
    date = new Date(date);
  }
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hour = date.getHours();
  const minute = date.getMinutes();
  return [year, month, day].map(formatNumber).join('-') + ' ' + [hour, minute].map(formatNumber).join(':');
}

function formatDate(date) {
  if (!date) return '';
  if (typeof date === 'string' || typeof date === 'number') {
    date = new Date(date);
  }
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(formatNumber).join('-');
}

function formatNumber(n) {
  n = n.toString();
  return n[1] ? n : '0' + n;
}

// 相对时间
function timeAgo(timestamp) {
  if (!timestamp) return '';
  const now = Date.now();
  const t = new Date(timestamp).getTime();
  const diff = now - t;

  const minute = 60 * 1000;
  const hour = minute * 60;
  const day = hour * 24;
  const week = day * 7;

  if (diff < minute) return '刚刚';
  if (diff < hour) return Math.floor(diff / minute) + '分钟前';
  if (diff < day) return Math.floor(diff / hour) + '小时前';
  if (diff < week) return Math.floor(diff / day) + '天前';
  return formatDate(timestamp);
}

// Toast
function showToast(title, icon, duration) {
  wx.showToast({
    title: title || '',
    icon: icon || 'none',
    duration: duration || 2000
  });
}

// Loading
function showLoading(title) {
  wx.showLoading({ title: title || '加载中...', mask: true });
}

function hideLoading() {
  wx.hideLoading();
}

// Modal
function showModal(content, title) {
  return new Promise((resolve) => {
    wx.showModal({
      title: title || '提示',
      content: content,
      success: (res) => resolve(res.confirm)
    });
  });
}

// 确认弹窗
function confirm(content, title) {
  return new Promise((resolve, reject) => {
    wx.showModal({
      title: title || '提示',
      content: content,
      success: (res) => {
        if (res.confirm) resolve();
        else reject();
      }
    });
  });
}

// 路由跳转
function navigateTo(url) {
  wx.navigateTo({ url: url });
}

function redirectTo(url) {
  wx.redirectTo({ url: url });
}

function switchTab(url) {
  wx.switchTab({ url: url });
}

function navigateBack(delta) {
  wx.navigateBack({ delta: delta || 1 });
}

// 防抖
function debounce(fn, delay) {
  let timer = null;
  return function () {
    const args = arguments;
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay || 300);
  };
}

// 节流
function throttle(fn, delay) {
  let lastTime = 0;
  return function () {
    const now = Date.now();
    if (now - lastTime > (delay || 300)) {
      fn.apply(this, arguments);
      lastTime = now;
    }
  };
}

// 难度标签class
function difficultyClass(difficulty) {
  const map = { '新手': 'tag-diff-easy', '进阶': 'tag-diff-mid', '高级': 'tag-diff-hard' };
  return map[difficulty] || 'tag-diff-mid';
}

// 格式化里程
function formatDistance(km) {
  if (!km && km !== 0) return '0 km';
  if (km < 1) return Math.round(km * 1000) + ' m';
  return km.toFixed(1) + ' km';
}

// 深拷贝
function deepClone(obj) {
  if (obj === null || typeof obj !== 'object') return obj;
  if (obj instanceof Date) return new Date(obj);
  if (obj instanceof Array) return obj.map(item => deepClone(item));
  const cloned = {};
  for (const key in obj) {
    if (obj.hasOwnProperty(key)) {
      cloned[key] = deepClone(obj[key]);
    }
  }
  return cloned;
}

module.exports = {
  formatTime,
  formatDate,
  formatNumber,
  timeAgo,
  showToast,
  showLoading,
  hideLoading,
  showModal,
  confirm,
  navigateTo,
  redirectTo,
  switchTab,
  navigateBack,
  debounce,
  throttle,
  difficultyClass,
  formatDistance,
  deepClone
};
