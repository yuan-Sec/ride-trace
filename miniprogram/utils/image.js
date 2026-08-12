// utils/image.js - 图片处理工具
const config = require('../config/config.js');

// 选择图片
function chooseImage(count) {
  return new Promise((resolve, reject) => {
    wx.chooseMedia({
      count: count || 9,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      sizeType: ['compressed'],
      success: (res) => resolve(res.tempFiles),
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

// 上传图片到云存储
function uploadImage(filePath, folder) {
  return new Promise((resolve, reject) => {
    const cloudPath = (folder || 'images') + '/' + Date.now() + '_' + Math.floor(Math.random() * 10000) + '.png';
    wx.cloud.uploadFile({
      cloudPath: cloudPath,
      filePath: filePath,
      success: (res) => resolve(res.fileID),
      fail: (err) => reject(err)
    });
  });
}

// 批量上传图片
async function uploadImages(filePaths, folder) {
  const fileIDs = [];
  for (const fp of filePaths) {
    try {
      // 先压缩再上传
      const compressed = await compressImage(fp);
      const fileID = await uploadImage(compressed, folder);
      fileIDs.push(fileID);
    } catch (err) {
      console.error('上传失败:', fp, err);
    }
  }
  return fileIDs;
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
  chooseAndCompress
};
