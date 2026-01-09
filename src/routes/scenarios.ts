// Scenarios routes

import { FastifyInstance } from 'fastify';
import { Type } from '@sinclair/typebox';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const ScenarioSchema = Type.Object({
  id: Type.String(),
  name: Type.String(),
  category: Type.String(),
  description: Type.String(),
  version: Type.String(),
  author: Type.String(),
  thumbnail: Type.Optional(Type.String()),
  isPremium: Type.Boolean(),
  price: Type.Optional(Type.Number()),
  createdAt: Type.String(),
  updatedAt: Type.String()
});

const ListScenariosQuerySchema = Type.Object({
  category: Type.Optional(Type.String()),
  includeDrafts: Type.Optional(Type.String())
});

const ListScenariosResponseSchema = Type.Object({
  scenarios: Type.Array(ScenarioSchema),
  total: Type.Number()
});

const ScenarioParamsSchema = Type.Object({
  id: Type.String()
});

const ProgressResponseSchema = Type.Object({
  scenarioId: Type.String(),
  userId: Type.String(),
  status: Type.String(),
  progress: Type.Number(),
  completedAt: Type.Optional(Type.String()),
  createdAt: Type.String(),
  updatedAt: Type.String()
});

export async function scenariosRoutes(app: FastifyInstance) {
  app.get('/api/scenarios', {
    schema: {
      description: 'List all published training scenarios',
      tags: ['Scenarios'],
      querystring: ListScenariosQuerySchema,
      response: {
        200: ListScenariosResponseSchema
      }
    }
  }, async (request, reply) => {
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

  app.get('/api/scenarios/:id', {
    schema: {
      description: 'Get a single scenario by ID',
      tags: ['Scenarios'],
      params: ScenarioParamsSchema,
      response: {
        200: ScenarioSchema,
        404: Type.Object({ error: Type.String() })
      }
    }
  }, async (request, reply) => {
    const { id } = request.params as { id: string };

    const scenario = await prisma.scenario.findUnique({
      where: { id }
    });

    if (!scenario) {
      return reply.status(404).send({ error: 'Scenario not found' });
    }

    return scenario;
  });

  app.get('/api/scenarios/:id/progress', {
    schema: {
      description: 'Get user progress for a specific scenario',
      tags: ['Scenarios'],
      security: [{ bearerAuth: [] }],
      params: ScenarioParamsSchema,
      response: {
        200: ProgressResponseSchema,
        404: Type.Object({ error: Type.String() })
      }
    }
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
