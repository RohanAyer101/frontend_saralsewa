import prisma from '../../config/prisma.js';
import { publicUser } from '../../utils/serializers.js';

export async function getSessionUser(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      role: true,
      providerProfile: { include: { category: true } }
    }
  });
  if (!user) return null;

  const base = publicUser(user);
  if (user.role.code !== 'PROVIDER' || !user.providerProfile) return base;

  return {
    ...base,
    providerProfile: {
      id: user.providerProfile.id,
      categoryId: user.providerProfile.categoryId,
      categoryName: user.providerProfile.category?.name ?? null,
      approvalStatus: user.providerProfile.approvalStatus,
      isActive: user.providerProfile.isActive,
      experienceYears: user.providerProfile.experienceYears,
      bio: user.providerProfile.bio
    }
  };
}
