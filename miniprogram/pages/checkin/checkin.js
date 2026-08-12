// pages/checkin/checkin.js - 打卡发布页
const app = getApp();
const request = require('../../utils/request.js');
const util = require('../../utils/util.js');
const imageUtil = require('../../utils/image.js');
const auth = require('../../utils/auth.js');

Page({
  data: {
    routeId: '',
    routeTitle: '',
    images: [],        // 本地临时路径
    rating: 0,         // 1-5
    comment: '',
    rideDate: '',       // 默认今天
    companions: 1,
    weather: '',        // 晴/阴/雨/雪
    weatherOptions: ['晴', '阴', '雨', '雪'],
    submitting: false,
    stars: [1, 2, 3, 4, 5] // 用于渲染
  },

  onLoad(options) {
    this.setData({
      routeId: options.route_id || '',
      routeTitle: options.route_title || '未知路线',
      rideDate: util.formatDate(new Date())
    });
  },

  // 选择照片
  async onChooseImage() {
    const remain = 9 - this.data.images.length;
    if (remain <= 0) {
      util.showToast('最多上传9张照片');
      return;
    }
    try {
      const tempFiles = await imageUtil.chooseImage(remain);
      const newPaths = tempFiles.map(f => f.tempFilePath);
      this.setData({ images: this.data.images.concat(newPaths) });
    } catch (e) {
      // 用户取消
    }
  },

  // 预览照片
  onPreviewImage(e) {
    const current = e.currentTarget.dataset.src;
    imageUtil.previewImage(this.data.images, current);
  },

  // 删除照片
  onDeleteImage(e) {
    const idx = e.currentTarget.dataset.idx;
    const images = this.data.images;
    images.splice(idx, 1);
    this.setData({ images });
  },

  // 选择评分
  onRatingTap(e) {
    this.setData({ rating: e.currentTarget.dataset.val });
  },

  // 输入评论
  onCommentInput(e) {
    this.setData({ comment: e.detail.value });
  },

  // 选择日期
  onDateChange(e) {
    this.setData({ rideDate: e.detail.value });
  },

  // 同行人数
  onCompanionsInput(e) {
    this.setData({ companions: parseInt(e.detail.value) || 1 });
  },

  // 选择天气
  onWeatherTap(e) {
    this.setData({ weather: e.currentTarget.dataset.val });
  },

  // 提交打卡
  async onSubmit() {
    if (this.data.images.length === 0) {
      util.showToast('请至少上传1张照片');
      return;
    }
    if (this.data.rating === 0) {
      util.showToast('请选择评分');
      return;
    }

    this.setData({ submitting: true });

    try {
      // 1. 确保登录
      await auth.ensureLogin();

      // 2. 上传图片
      util.showLoading('发布中...');
      const fileIDs = await imageUtil.uploadImages(this.data.images, 'checkins');

      // 3. 调用云函数
      await request.call('publishCheckin', {
        route_id: this.data.routeId,
        images: fileIDs,
        comment: this.data.comment,
        rating: this.data.rating,
        ride_date: this.data.rideDate,
        companions: this.data.companions,
        weather: this.data.weather
      });

      util.hideLoading();
      util.showToast('打卡成功！', 'success');

      // 通知详情页刷新
      const pages = getCurrentPages();
      const prevPage = pages[pages.length - 2];
      if (prevPage && prevPage.data.needsRefresh !== undefined) {
        prevPage.setData({ needsRefresh: true });
      }
      app.globalData.needsRefresh = true;

      setTimeout(() => {
        wx.navigateBack();
      }, 1500);
    } catch (err) {
      util.hideLoading();
      console.error('打卡失败:', err);
      if (err && err.errMsg && err.errMsg.indexOf('getUserProfile') > -1) {
        // 用户拒绝授权
      } else {
        util.showToast('打卡失败，请重试');
      }
    } finally {
      this.setData({ submitting: false });
    }
  }
});
