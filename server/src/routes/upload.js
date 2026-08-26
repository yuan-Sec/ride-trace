const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const express = require('express');
const multer = require('multer');
const asyncHandler = require('../middleware/async-handler');
const { success } = require('../utils/response');
const { AppError } = require('../errors');

const allowedFolders = new Set(['routes', 'checkins', 'avatars', 'misc']);

function detectImage(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { extension: '.jpg', mime: 'image/jpeg' };
  }
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    return { extension: '.png', mime: 'image/png' };
  }
  if (buffer.length >= 12 && buffer.subarray(0, 4).toString() === 'RIFF' && buffer.subarray(8, 12).toString() === 'WEBP') {
    return { extension: '.webp', mime: 'image/webp' };
  }
  return null;
}

module.exports = function createUploadRouter({ auth, config }) {
  const router = express.Router();
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1 } });

  router.post('/upload', auth.authenticate, upload.single('file'), asyncHandler(async (req, res) => {
    if (!req.file) throw new AppError(400, 'FILE_REQUIRED', '请选择要上传的图片');
    const kind = detectImage(req.file.buffer);
    if (!kind) throw new AppError(415, 'UNSUPPORTED_IMAGE', '仅支持 JPG、PNG 或 WebP 图片');
    const folder = allowedFolders.has(req.body.folder) ? req.body.folder : 'misc';
    const destination = path.join(config.uploadDir, folder);
    await fs.mkdir(destination, { recursive: true });
    const filename = `${crypto.randomUUID()}${kind.extension}`;
    await fs.writeFile(path.join(destination, filename), req.file.buffer, { flag: 'wx' });
    return success(res, {
      url: `/uploads/${folder}/${filename}`,
      mime_type: kind.mime,
      size: req.file.size
    }, '上传成功', 201);
  }));

  return router;
};
