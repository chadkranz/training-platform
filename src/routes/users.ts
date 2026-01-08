// Users routes

import { FastifyInstance } from 'fastify';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function usersRoutes(app: FastifyInstance) {
  // Get current user profile
  app.get('/api/users/me', {
    onRequest: [app.authenticate]
  }, async (request, reply) => {
    const userId = (request.user as any).sub;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        displayName: true,
        provider: true,
        createdAt: true,
        lastLogin: true
      }
    });

    if (!user) {
      return reply.status(404).send({ error: 'User not found' });
    }

    return user;
  });

  // Update user profile
  app.patch('/api/users/me', {
    onRequest: [app.authenticate]
  }, async (request, reply) => {
    const userId = (request.user as any).sub;
    const { displayName } = request.body as { displayName?: string };

    const user = await prisma.user.update({
      where: { id: userId },
      data: { displayName },
      select: {
        id: true,
        email: true,
        displayName: true,
        provider: true,
        createdAt: true,
        lastLogin: true
      }
    });

    return user;
  });
}
