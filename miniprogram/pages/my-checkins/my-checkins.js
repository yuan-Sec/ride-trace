// pages/my-checkins/my-checkins.js - 我的打卡列表
const app = getApp();
const request = require('../../utils/request.js');
const util = require('../../utils/util.js');
const auth = require('../../utils/auth.js');

Page({
  data: {
    list: [],
    page: 1,
    pageSize: 10,
    hasMore: true,
    loading: false
  },

  onLoad() {
    auth.ensureLogin().then(() => {
      this.loadList(true);
    }).catch(() => {
      util.showToast('请先登录');
    });
  },

  onShow() {
    if (this.data.needsRefresh) {
      this.setData({ needsRefresh: false });
      this.loadList(true);
    }
  },

  async loadList(reset) {
    if (this.data.loading) return;
    if (!reset && !this.data.hasMore) return;

    this.setData({ loading: true });

    const page = reset ? 1 : this.data.page;
    try {
      const data = await request.call('getMyCheckins', {
        page: page,
        pageSize: this.data.pageSize
      });

      const newList = data.list || [];
      // 格式化每条打卡
      newList.forEach(c => {
        c.timeAgo = util.timeAgo(c.created_at);
        c.rideDateStr = util.formatDate(c.ride_date);
        c.cover = (c.images && c.images[0]) || '';
        // 最多展示3张
        c.showImages = (c.images || []).slice(0, 3);
        // 评分星级数组，便于循环渲染
        const ratingVal = c.rating || 0;
        c.stars = [];
        for (let i = 0; i < 5; i++) {
          c.stars.push(i < ratingVal ? 1 : 0);
        }
      });

      const list = reset ? newList : this.data.list.concat(newList);

      this.setData({
        list: list,
        page: page + 1,
        hasMore: data.hasMore !== false,
        loading: false
      });
    } catch (err) {
      console.error('loadList err', err);
      this.setData({ loading: false });
    }
  },

  onTap(e) {
    const id = e.currentTarget.dataset.routeId;
    if (id) {
      util.navigateTo('/pages/route-detail/route-detail?id=' + id);
    }
  },

  onPreviewImage(e) {
    const { urls, current } = e.currentTarget.dataset;
    wx.previewImage({
      current: current,
      urls: urls || []
    });
  },

  onPullDownRefresh() {
    this.loadList(true);
    setTimeout(() => wx.stopPullDownRefresh(), 1000);
  },

  onReachBottom() {
    this.loadList(false);
  }
});
