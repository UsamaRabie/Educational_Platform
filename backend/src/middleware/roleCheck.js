export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `الدور (${req.user?.role || 'غير محدد'}) غير مصرح له بتنفيذ هذا الإجراء / Role (${req.user?.role}) is not authorized`,
      });
    }
    next();
  };
};
