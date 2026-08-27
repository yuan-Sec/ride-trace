// config.js - 全局配置文件
// 开发者工具使用本机 API；真机调试需替换为电脑局域网 IP。
const API_BASES = {
  develop: 'http://127.0.0.1:3100',
  trial: 'https://ride.teamspeakk.xyz',
  release: 'https://ride.teamspeakk.xyz'
};

function getEnvVersion() {
  try {
    const account = wx.getAccountInfoSync();
    return (account && account.miniProgram && account.miniProgram.envVersion) || 'develop';
  } catch (e) {
    return 'develop';
  }
}

function getApiBase() {
  const envVersion = getEnvVersion();
  return API_BASES[envVersion] || API_BASES.develop;
}

module.exports = {
  API_BASES,
  getApiBase,

  // 腾讯地图key（请在腾讯位置服务申请）
  MAP_KEY: 'TSOBZ-6N2C3-5AJ3G-RZJMQ-X2Q4E-N3BYT',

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
