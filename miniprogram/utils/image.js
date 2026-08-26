// utils/image.js - 图片处理工具（自建后端版）
const config = require('../config/config.js');

// 将后端返回的图片地址转为可访问的完整 URL（兼容相对路径 /uploads/xxx 与完整地址）
function resolveImageUrl(u) {
  if (!u) return '';
  if (typeof u !== 'string') return '';
  if (u.startsWith('http://') || u.startsWith('https://')) return u;
  if (u.startsWith('/')) return config.getApiBase() + u;
  return u;
}

// 批量转换
function resolveImageUrls(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.map(resolveImageUrl).filter(Boolean);
}

// 选择图片
function chooseImage(count) {
  return new Promise((resolve, reject) => {
    wx.chooseMedia({
      count: count || 9,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      sizeType: ['compressed'],
      success: (res) => {
        const oversized = (res.tempFiles || []).find(file => Number(file.size) > config.IMAGE.MAX_SIZE);
        if (oversized) {
          reject(new Error('单张图片不能超过10MB'));
          return;
        }
        resolve(res.tempFiles || []);
      },
      fail: (err) => reject(err)
    });
  });
}

// 压缩图片
function compressImage(src) {
  return new Promise((resolve, reject) => {
    wx.compressImage({
      src: src,
      quality: config.IMAGE.COMPRESS_QUALITY,
      compressedWidth: config.IMAGE.MAX_WIDTH,
      success: (res) => resolve(res.tempFilePath),
      fail: () => resolve(src) // 压缩失败用原图
    });
  });
}

// 上传图片到自建后端
function uploadImage(filePath, folder) {
  return new Promise((resolve, reject) => {
    const token = wx.getStorageSync('token') || '';
    wx.uploadFile({
      url: config.getApiBase() + '/api/upload',
      filePath: filePath,
      name: 'file',
      formData: { folder: folder || 'misc' },
      header: {
        'Authorization': 'Bearer ' + token
      },
      success: (res) => {
        try {
          const data = JSON.parse(res.data);
          if (res.statusCode >= 200 && res.statusCode < 300 && data.code === 0 && data.data && data.data.url) {
            resolve(data.data.url);
          } else {
            reject(new Error((data && data.message) || '上传失败'));
          }
        } catch (e) {
          reject(new Error('上传响应解析失败'));
        }
      },
      fail: (err) => reject(err)
    });
  });
}

// 批量上传图片
async function uploadImages(filePaths, folder) {
  const urls = [];
  for (const fp of filePaths) {
    // 任一图片失败就中止，避免发布出图片缺失的不完整内容。
    const compressed = await compressImage(fp);
    const url = await uploadImage(compressed, folder);
    urls.push(url);
  }
  return urls;
}

// 预览图片
function previewImage(urls, current) {
  wx.previewImage({
    urls: urls,
    current: current || urls[0]
  });
}

// 获取图片临时路径
async function chooseAndCompress(count) {
  const tempFiles = await chooseImage(count);
  const compressed = [];
  for (const f of tempFiles) {
    const cp = await compressImage(f.tempFilePath);
    compressed.push(cp);
  }
  return compressed;
}

module.exports = {
  chooseImage,
  compressImage,
  uploadImage,
  uploadImages,
  previewImage,
  chooseAndCompress,
  resolveImageUrl,
  resolveImageUrls
};
