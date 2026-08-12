// config.js - 全局配置文件
module.exports = {
  // 腾讯地图key（请在腾讯位置服务申请）
  MAP_KEY: 'TSOBZ-6N2C3-5AJ3G-RZJMQ-X2Q4E-N3BYT',

  // 云开发环境ID
  CLOUD_ENV: 'cloud1-d2gk8tkk1d64e0601',

  // 图片上传配置
  IMAGE: {
    MAX_SIZE: 10 * 1024 * 1024,
    MAX_COUNT: 9,
    COMPRESS_QUALITY: 80,
    MAX_WIDTH: 1000
  },

  // 路线配置
  ROUTE: {
    MAX_WAYPOINTS: 10,
    MAX_SCENIC_SPOTS: 5,
    MIN_DISTANCE: 1,
    MAX_DISTANCE: 9999
  },

  // 分页配置
  PAGE_SIZE: 10,

  // 难度等级
  DIFFICULTY_LEVELS: ['新手', '进阶', '高级'],

  // 季节
  SEASONS: ['春', '夏', '秋', '冬'],

  // 天气
  WEATHER_OPTIONS: ['晴', '阴', '雨', '雪']
};
