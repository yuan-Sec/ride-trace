// pages/settings/settings.js - 设置页
const app = getApp();
const util = require('../../utils/util.js');
const auth = require('../../utils/auth.js');

Page({
  data: {
    activeTab: 'about',
    feedbackContent: '',
    cacheSize: '计算中...'
  },

  onLoad(options) {
    if (options.tab) {
      this.setData({ activeTab: options.tab });
    }
    this.calcCache();
  },

  // 切换Tab
  onTabChange(e) {
    this.setData({ activeTab: e.currentTarget.dataset.tab });
  },

  // 清除缓存
  onClearCache() {
    wx.showModal({
      title: '提示',
      content: '确定清除本地缓存？',
      success: (res) => {
        if (res.confirm) {
          // 保留登录信息
          const userInfo = wx.getStorageSync('userInfo');
          wx.clearStorageSync();
          if (userInfo) wx.setStorageSync('userInfo', userInfo);
          this.setData({ cacheSize: '0 KB' });
          util.showToast('缓存已清除', 'success');
        }
      }
    });
  },

  // 计算缓存大小
  calcCache() {
    try {
      const info = wx.getStorageInfoSync();
      const sizeKB = (info.currentSize || 0);
      let sizeStr = '';
      if (sizeKB < 1024) sizeStr = sizeKB + ' KB';
      else sizeStr = (sizeKB / 1024).toFixed(2) + ' MB';
      this.setData({ cacheSize: sizeStr });
    } catch (e) {
      this.setData({ cacheSize: '0 KB' });
    }
  },

  // 反馈输入
  onFeedbackInput(e) {
    this.setData({ feedbackContent: e.detail.value });
  },

  // 提交反馈
  onSubmitFeedback() {
    if (!this.data.feedbackContent.trim()) {
      util.showToast('请输入反馈内容');
      return;
    }
    // 调用微信内置反馈或存储
    util.showToast('感谢反馈！', 'success');
    this.setData({ feedbackContent: '' });
  },

  // 退出登录
  onLogout() {
    wx.showModal({
      title: '提示',
      content: '确定退出登录？',
      success: (res) => {
        if (res.confirm) {
          auth.logout();
          util.showToast('已退出登录', 'success');
          setTimeout(() => wx.navigateBack(), 1000);
        }
      }
    });
  },

  // 复制版本号
  onCopyVersion() {
    wx.setClipboardData({ data: '1.0.0' });
  }
});
