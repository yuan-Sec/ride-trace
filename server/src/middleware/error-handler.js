const { ZodError } = require('zod');
const multer = require('multer');
const { AppError } = require('../errors');

function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  if (error instanceof ZodError) {
    return res.status(400).json({
      code: 'VALIDATION_ERROR',
      message: '请求参数不正确',
      details: error.issues.map(issue => ({ path: issue.path.join('.'), message: issue.message }))
    });
  }

  if (error && error.code === '23505') {
    return res.status(409).json({ code: 'CONFLICT', message: '数据已存在' });
  }

  if (error instanceof multer.MulterError) {
    const message = error.code === 'LIMIT_FILE_SIZE' ? '图片不能超过10MB' : '图片上传失败';
    return res.status(400).json({ code: error.code, message });
  }

  if (error instanceof AppError) {
    return res.status(error.status).json({
      code: error.code,
      message: error.message,
      ...(error.details ? { details: error.details } : {})
    });
  }

  if (req.log) req.log.error({ err: error }, 'unhandled request error');
  else console.error(error);
  return res.status(500).json({ code: 'INTERNAL_ERROR', message: '服务器内部错误' });
}

module.exports = errorHandler;
