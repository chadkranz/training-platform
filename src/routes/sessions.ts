// Sessions routes

import { FastifyInstance } from 'fastify';
import { Type } from '@sinclair/typebox';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const ManeuverSchema = Type.Object({
  id: Type.String(),
  sessionId: Type.String(),
  name: Type.String(),
  status: Type.String(),
  score: Type.Optional(Type.Number()),
  startedAt: Type.String(),
  completedAt: Type.Optional(Type.String())
});

const TelemetryDataSchema = Type.Object({
  id: Type.String(),
  sessionId: Type.String(),
  timestamp: Type.String(),
  latitude: Type.Number(),
  longitude: Type.Number(),
  altitude: Type.Number(),
  heading: Type.Number(),
  speed: Type.Number()
});

const SessionSchema = Type.Object({
  id: Type.String(),
  userId: Type.String(),
  scenarioId: Type.Optional(Type.String()),
  aircraft: Type.Optional(Type.String()),
  airport: Type.Optional(Type.String()),
  startTime: Type.String(),
  endTime: Type.Optional(Type.String()),
  duration: Type.Optional(Type.Number()),
  maneuvers: Type.Array(ManeuverSchema),
  telemetry: Type.Array(TelemetryDataSchema)
});

const ListSessionsQuerySchema = Type.Object({
  limit: Type.Optional(Type.String()),
  offset: Type.Optional(Type.String()),
  startDate: Type.Optional(Type.String()),
  endDate: Type.Optional(Type.String())
});

const ListSessionsResponseSchema = Type.Object({
  sessions: Type.Array(SessionSchema),
  total: Type.Number(),
  hasMore: Type.Boolean()
});

const SessionParamsSchema = Type.Object({
  id: Type.String()
});

const StatsResponseSchema = Type.Object({
  totalSessions: Type.Number(),
  totalFlightTime: Type.Number(),
  totalManeuvers: Type.Number(),
  uniqueAircraft: Type.Array(Type.String()),
  uniqueAirports: Type.Array(Type.String()),
  averageSessionDuration: Type.Number()
});

export async function sessionsRoutes(app: FastifyInstance) {
  app.get('/api/sessions', {
    schema: {
      description: 'List user training sessions',
      tags: ['Sessions'],
      security: [{ bearerAuth: [] }],
      querystring: ListSessionsQuerySchema,
      response: {
        200: ListSessionsResponseSchema
      }
    }
  }, async (request, reply) => {
    const userId = (request.user as any).sub;
    const { limit, offset, startDate, endDate } = request.query as {
      limit?: string;
      offset?: string;
      startDate?: string;
      endDate?: string;
    };

    const where: any = { userId };

    if (startDate) {
      where.startTime = { gte: new Date(startDate) };
    }

    if (endDate) {
      where.endTime = { lte: new Date(endDate) };
    }

    const sessions = await prisma.session.findMany({
      where,
      orderBy: { startTime: 'desc' },
      take: parseInt(limit || '20', 10),
      skip: parseInt(offset || '0', 10),
      include: {
        maneuvers: true
      }
    });

    const total = await prisma.session.count({ where });

    return {
      sessions,
      total,
      hasMore: parseInt(offset || '0', 10) + sessions.length < total
    };
  });

  app.get('/api/sessions/:id', {
    schema: {
      description: 'Get a single session by ID',
      tags: ['Sessions'],
      security: [{ bearerAuth: [] }],
      params: SessionParamsSchema,
      response: {
        200: SessionSchema,
        404: Type.Object({ error: Type.String() })
      }
    }
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const userId = (request.user as any).sub;

    const session = await prisma.session.findFirst({
      where: { id, userId },
      include: {
        maneuvers: true,
        telemetry: true
      }
    });

    if (!session) {
      return reply.status(404).send({ error: 'Session not found' });
    }

    return session;
  });

  app.get('/api/sessions/stats', {
    schema: {
      description: 'Get session statistics for current user',
      tags: ['Sessions'],
      security: [{ bearerAuth: [] }],
      response: {
        200: StatsResponseSchema
      }
    }
  }, async (request, reply) => {
    const userId = (request.user as any).sub;

    const sessions = await prisma.session.findMany({
      where: { userId }
    });

    const totalFlightTime = sessions.reduce((sum, s) => sum + (s.duration || 0), 0);
    const totalSessions = sessions.length;
    const totalManeuvers = sessions.reduce(
      (sum, s) => sum + (s as any)._count?.maneuvers || 0,
      0
    );

    // Get unique aircraft
    const aircraft = [...new Set(sessions.map(s => s.aircraft).filter(Boolean))];
    const airports = [...new Set(sessions.map(s => s.airport).filter(Boolean))];

    return {
      totalSessions,
      totalFlightTime,
      totalManeuvers,
      uniqueAircraft: aircraft,
      uniqueAirports: airports,
      averageSessionDuration: totalSessions > 0 ? totalFlightTime / totalSessions : 0
    };
  });
}
