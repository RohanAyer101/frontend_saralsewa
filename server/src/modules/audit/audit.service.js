import prisma from '../../config/prisma.js';

export async function writeAudit({ actorId = null, action, entityType, entityId = null, metadata = null, ip = null }) {
  try {
    await prisma.auditLog.create({
      data: {
        actorId,
        action,
        entityType,
        entityId,
        metadata: metadata ? JSON.stringify(metadata) : null,
        ip
      }
    });
  } catch (error) {
    // Audit failures must never break the business operation, but should be visible in logs.
    console.error('[audit] failed to write audit log', error);
  }
}
