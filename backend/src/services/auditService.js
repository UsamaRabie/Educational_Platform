import { AuditLog } from '../models/AuditLog.js';

export const logAudit = async ({ actorId, action, targetType, targetId, details = {}, req = null }) => {
  try {
    let ipAddress = '';
    if (req) {
      ipAddress = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '';
    }

    await AuditLog.create({
      actorId,
      action,
      targetType,
      targetId: String(targetId || ''),
      details,
      ipAddress,
    });
  } catch (error) {
    console.error('Audit log creation failed:', error.message);
  }
};
