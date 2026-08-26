class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function notFound(message = '资源不存在') {
  return new AppError(404, 'NOT_FOUND', message);
}

module.exports = { AppError, notFound };
