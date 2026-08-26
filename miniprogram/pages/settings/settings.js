// pages/settings/settings.js - 设置页
const app = getApp();
const util = require('../../utils/util.js');
const auth = require('../../utils/auth.js');
const request = require('../../utils/request.js');

Page({
  data: {
    activeTab: 'about',
    feedbackContent: '',
    cacheSize: '计算中...',
    submittingFeedback: false,
    deletingAccount: false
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
          const token = wx.getStorageSync('token');
          wx.clearStorageSync();
          if (userInfo) wx.setStorageSync('userInfo', userInfo);
          if (token) wx.setStorageSync('token', token);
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
  async onSubmitFeedback() {
    if (!this.data.feedbackContent.trim()) {
      util.showToast('请输入反馈内容');
      return;
    }
    if (this.data.submittingFeedback) return;
    try {
      await auth.ensureLogin();
      this.setData({ submittingFeedback: true });
      const appBaseInfo = wx.getAppBaseInfo ? wx.getAppBaseInfo() : {};
      await request.call('submitFeedback', {
        content: this.data.feedbackContent.trim(),
        client: 'weapp',
        client_version: appBaseInfo.version || '1.0.0'
      });
      util.showToast('感谢反馈！', 'success');
      this.setData({ feedbackContent: '' });
    } catch (err) {
      console.error('submit feedback fail', err);
    } finally {
      this.setData({ submittingFeedback: false });
    }
  },

  onUserAgreement() {
    wx.navigateTo({ url: '/pages/legal/legal?tab=terms' });
  },

  onPrivacyPolicy() {
    wx.navigateTo({ url: '/pages/legal/legal?tab=privacy' });
  },

  onDeleteAccount() {
    if (!app.globalData.isLogin || !wx.getStorageSync('token')) {
      util.showToast('当前未登录');
      return;
    }
    wx.showModal({
      title: '注销账号',
      content: '账号、个人资料和关联内容将按服务规则删除或匿名化。此操作不可撤销，确定继续吗？',
      confirmText: '确认注销',
      confirmColor: '#D32F2F',
      success: async (res) => {
        if (!res.confirm || this.data.deletingAccount) return;
        this.setData({ deletingAccount: true });
        try {
          await request.call('deleteAccount', {}, {
            showLoading: true,
            loadingText: '正在注销...'
          });
          auth.logout();
          util.showToast('账号已注销', 'success');
          setTimeout(() => wx.reLaunch({ url: '/pages/index/index' }), 1000);
        } catch (err) {
          console.error('delete account fail', err);
        } finally {
          this.setData({ deletingAccount: false });
        }
      }
    });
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
