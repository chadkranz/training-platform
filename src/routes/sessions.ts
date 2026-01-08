// Sessions routes

import { FastifyInstance } from 'fastify';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function sessionsRoutes(app: FastifyInstance) {
  // List user sessions
  app.get('/api/sessions', {
    onRequest: [app.authenticate]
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

  // Get single session
  app.get('/api/sessions/:id', {
    onRequest: [app.authenticate]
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

  // Get session summary/stats
  app.get('/api/sessions/stats', {
    onRequest: [app.authenticate]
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
