import fs from 'node:fs';
import prisma from '../../config/prisma.js';
import { badRequest, forbidden, notFound } from '../../utils/ApiError.js';
import { savePrivateDocument, resolvePrivateDocument, removePrivateDocument } from '../../infra/storage.js';
import { PERMISSIONS } from '../../config/constants.js';

async function getOwnProfile(userId) {
  const profile = await prisma.providerProfile.findUnique({ where: { userId } });
  if (!profile) throw forbidden('Provider profile not found');
  return profile;
}

export async function listOwnDocuments(userId) {
  const profile = await getOwnProfile(userId);
  return prisma.document.findMany({
    where: { providerProfileId: profile.id },
    orderBy: { createdAt: 'desc' }
  });
}

export async function uploadDocument(userId, { type, file }) {
  const profile = await getOwnProfile(userId);
  if (!file) throw badRequest('A document file is required');
  if (!['CITIZENSHIP', 'CTEVT_LICENSE', 'OTHER'].includes(type)) throw badRequest('Invalid document type');

  const storedName = await savePrivateDocument(file.buffer, file.mimetype);
  try {
    return await prisma.document.create({
      data: {
        providerProfileId: profile.id,
        type,
        originalName: file.originalname.slice(0, 200),
        storedName,
        mimeType: file.mimetype,
        size: file.size,
        verificationStatus: 'PENDING'
      }
    });
  } catch (error) {
    await removePrivateDocument(storedName);
    throw error;
  }
}

export async function deleteOwnDocument(userId, documentId) {
  const profile = await getOwnProfile(userId);
  const doc = await prisma.document.findUnique({ where: { id: documentId } });
  if (!doc) throw notFound('Document not found');
  if (doc.providerProfileId !== profile.id) throw forbidden('You can only remove your own documents');
  if (doc.verificationStatus === 'VERIFIED') throw badRequest('Verified documents cannot be removed');
  await prisma.document.delete({ where: { id: doc.id } });
  await removePrivateDocument(doc.storedName);
  return null;
}

export async function getAuthorizedDocument(user, documentId) {
  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    include: { providerProfile: { select: { userId: true } } }
  });
  if (!doc) throw notFound('Document not found');

  const isOwner = doc.providerProfile.userId === user.id;
  const isAdmin = user.role === 'ADMIN' && user.permissions.has(PERMISSIONS.ADMIN_DOCUMENTS_MANAGE);
  if (!isOwner && !isAdmin) throw forbidden('You are not allowed to access this document');

  const filePath = resolvePrivateDocument(doc.storedName);
  if (!fs.existsSync(filePath)) throw notFound('Document file is missing from storage');
  return { doc, filePath };
}
