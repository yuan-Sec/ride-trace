Page({
  data: {
    activeTab: 'terms',
    updatedAt: '2026-08-26'
  },

  onLoad(options) {
    this.setData({ activeTab: options.tab === 'privacy' ? 'privacy' : 'terms' });
  },

  onTabChange(e) {
    this.setData({ activeTab: e.currentTarget.dataset.tab });
  }
});
