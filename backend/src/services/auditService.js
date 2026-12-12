import { AuditLog } from '../models/AuditLog.js';

export const logAudit = async ({ actorId, action, targetType, targetId, details = {}, req = null }) => {
  try {
    let ipAddress = '';
    if (req) {
      // req.ip honours the trust proxy setting, so a client cannot spoof its own
      // address through the X-Forwarded-For header.
      ipAddress = req.ip || req.socket?.remoteAddress || '';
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
