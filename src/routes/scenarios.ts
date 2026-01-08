// Scenarios routes

import { FastifyInstance } from 'fastify';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function scenariosRoutes(app: FastifyInstance) {
  // List all published scenarios
  app.get('/api/scenarios', async (request, reply) => {
    const { category, includeDrafts } = request.query as {
      category?: string;
      includeDrafts?: string;
    };

    const where: any = {
      isPublished: true
    };

    if (category) {
      where.category = category;
    }

    if (includeDrafts === 'true' && request.user) {
      delete where.isPublished;
    }

    const scenarios = await prisma.scenario.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        category: true,
        description: true,
        version: true,
        author: true,
        thumbnail: true,
        isPremium: true,
        price: true,
        createdAt: true,
        updatedAt: true
      }
    });

    return {
      scenarios,
      total: scenarios.length
    };
  });

  // Get single scenario
  app.get('/api/scenarios/:id', async (request, reply) => {
    const { id } = request.params as { id: string };

    const scenario = await prisma.scenario.findUnique({
      where: { id }
    });

    if (!scenario) {
      return reply.status(404).send({ error: 'Scenario not found' });
    }

    return scenario;
  });

  // Get scenario progress for user
  app.get('/api/scenarios/:id/progress', {
    onRequest: [app.authenticate]
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const userId = (request.user as any).sub;

    const progress = await prisma.scenarioProgress.findUnique({
      where: {
        scenarioId_userId: {
          scenarioId: id,
          userId
        }
      }
    });

    if (!progress) {
      return reply.status(404).send({ error: 'Progress not found' });
    }

    return progress;
  });
}
