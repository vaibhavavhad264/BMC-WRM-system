import AuditLog from '../models/AuditLog.js';

export async function recordAudit({ action, entityType, entityId = '', summary, user, details = {} }) {
  try {
    await AuditLog.create({
      action,
      entityType,
      entityId: String(entityId),
      summary,
      performedBy: user?._id || null,
      performedByRole: user?.role || 'system',
      details,
    });
  } catch (err) {
    console.error('Audit log error:', err.message);
  }
}
