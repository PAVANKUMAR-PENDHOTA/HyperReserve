class AppError extends Error {
  constructor(status, title, detail, code = 'APP_ERROR', extensions = {}) {
    super(detail || title);
    this.name = 'AppError';
    this.status = status;
    this.title = title;
    this.detail = detail || title;
    this.code = code;
    this.extensions = extensions;
    Error.captureStackTrace?.(this, this.constructor);
  }
}

module.exports = AppError;
