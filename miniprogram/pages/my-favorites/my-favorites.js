// pages/my-favorites/my-favorites.js - 我的收藏列表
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
      const data = await request.call('getMyFavorites', {
        page: page,
        pageSize: this.data.pageSize
      });

      const rawList = data.list || [];
      // 收藏记录可能包含 route 对象，统一扁平化为路线信息
      const newList = rawList.map(raw => {
        const r = raw.route || raw;
        return {
          _id: r._id,
          title: r.title,
          cover: imageUtil.resolveImageUrl((r.cover_images && r.cover_images[0]) || ''),
          distanceText: util.formatDistance(r.distance),
          ratingVal: r.stats ? r.stats.rating : (r.rating || 0),
          timeAgo: util.timeAgo(r.created_at),
          diffClass: util.difficultyClass(r.difficulty),
          difficulty: r.difficulty
        };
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

  onGoExplore() {
    util.switchTab('/pages/index/index');
  },

  onPullDownRefresh() {
    this.loadList(true);
    setTimeout(() => wx.stopPullDownRefresh(), 1000);
  },

  onReachBottom() {
    this.loadList(false);
  }
});
