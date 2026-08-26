// pages/my-routes/my-routes.js - 我的路线列表
const app = getApp();
const request = require('../../utils/request.js');
const util = require('../../utils/util.js');
const auth = require('../../utils/auth.js');
const imageUtil = require('../../utils/image.js');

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

  // 从发布页返回或下拉刷新后刷新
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
      const data = await request.call('getMyRoutes', {
        page: page,
        pageSize: this.data.pageSize
      });

      const newList = data.list || [];
      // 格式化每条路线
      newList.forEach(r => {
        r.cover = imageUtil.resolveImageUrl((r.cover_images && r.cover_images[0]) || '');
        r.distanceText = util.formatDistance(r.distance);
        r.ratingVal = r.stats ? r.stats.rating : (r.rating || 0);
        r.timeAgo = util.timeAgo(r.created_at);
        r.diffClass = util.difficultyClass(r.difficulty);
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

  onRouteTap(e) {
    const id = e.currentTarget.dataset.id;
    util.navigateTo('/pages/route-detail/route-detail?id=' + id);
  },

  onPublishTap() {
    util.navigateTo('/pages/publish-route/publish-route');
  },

  onPullDownRefresh() {
    this.loadList(true);
    setTimeout(() => wx.stopPullDownRefresh(), 1000);
  },

  onReachBottom() {
    this.loadList(false);
  }
});
