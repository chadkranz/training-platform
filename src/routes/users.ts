// Users routes

import { FastifyInstance } from 'fastify';
import { Type } from '@sinclair/typebox';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const UserResponseSchema = Type.Object({
  id: Type.String(),
  email: Type.String(),
  displayName: Type.String(),
  provider: Type.String(),
  createdAt: Type.String(),
  lastLogin: Type.Optional(Type.String())
});

const UpdateProfileBodySchema = Type.Object({
  displayName: Type.Optional(Type.String({ minLength: 1 }))
});

export async function usersRoutes(app: FastifyInstance) {
  app.get('/api/users/me', {
    schema: {
      description: 'Get current user profile',
      tags: ['Users'],
      security: [{ bearerAuth: [] }],
      response: {
        200: UserResponseSchema,
        404: Type.Object({ error: Type.String() })
      }
    }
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

  app.patch('/api/users/me', {
    schema: {
      description: 'Update current user profile',
      tags: ['Users'],
      security: [{ bearerAuth: [] }],
      body: UpdateProfileBodySchema,
      response: {
        200: UserResponseSchema
      }
    }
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
