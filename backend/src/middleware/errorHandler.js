const GENERIC_SERVER_ERROR = 'خطأ في الخادم الداخلي / Internal Server Error';
const INVALID_INPUT = 'بيانات الطلب غير صالحة / Invalid request input';

// Never leak stack traces or internal driver messages to the client.
// Known input problems become 400s with a generic message; everything else is a
// 500 with a generic message and the details only in the server log.
export const errorHandler = (err, req, res, next) => {
  console.error('Error occurred:', err);

  let statusCode = res.statusCode && res.statusCode !== 200 ? res.statusCode : 500;
  let message = GENERIC_SERVER_ERROR;

  // Domain errors raised on purpose by the services carry their own 4xx status
  // and a message that is safe to show to the user.
  if (err.statusCode && err.statusCode < 500) {
    return res.status(err.statusCode).json({ success: false, message: err.message });
  }

  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((val) => val.message)
      .join(', ');
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = INVALID_INPUT;
  } else if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    message = `القيمة المدخلة في حقل (${field}) مستخدمة بالفعل / Duplicate value for ${field}`;
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'رمز التحقق غير صالح / Invalid token';
  } else if (err.name === 'MulterError') {
    statusCode = 400;
    message = 'ملف غير صالح / Invalid upload';
  } else if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = INVALID_INPUT;
  } else if (statusCode < 500) {
    // A 4xx raised elsewhere keeps its own message.
    message = err.message || INVALID_INPUT;
  }

  res.status(statusCode).json({
    success: false,
    message,
  });
};

export const notFound = (req, res) => {
  res.status(404).json({ success: false, message: 'المسار غير موجود / Route not found' });
};
