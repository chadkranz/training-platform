import { FastifyInstance } from 'fastify';
import { Type } from '@sinclair/typebox';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const ScenarioProgressSchema = Type.Object({
  id: Type.String(),
  scenarioId: Type.String(),
  status: Type.String(),
  attempts: Type.Number(),
  bestScore: Type.Optional(Type.Number()),
  lastScore: Type.Optional(Type.Number()),
  firstAttemptAt: Type.Optional(Type.String()),
  completedAt: Type.Optional(Type.String()),
});

const UserProgressResponseSchema = Type.Object({
  scenarios: Type.Array(ScenarioProgressSchema),
  statistics: Type.Object({
    totalAttempts: Type.Number(),
    completed: Type.Number(),
    inProgress: Type.Number(),
    averageScore: Type.Number(),
  }),
});

const LeaderboardEntrySchema = Type.Object({
  userId: Type.String(),
  displayName: Type.String(),
  totalSessions: Type.Number(),
  averageScore: Type.Number(),
  bestScore: Type.Number(),
});

const LeaderboardResponseSchema = Type.Object({
  rankings: Type.Array(LeaderboardEntrySchema),
});

export async function progressRoutes(app: FastifyInstance) {
  app.get('/api/users/:userId/progress', {
    schema: {
      description: 'Get user progress for all scenarios',
      tags: ['Progress'],
      params: Type.Object({
        userId: Type.String()
      }),
      response: {
        200: UserProgressResponseSchema
      }
    }
  }, async (request, reply) => {
    const { userId } = request.params as { userId: string };

    const progress = await prisma.scenarioProgress.findMany({
      where: { userId }
    });

    const statistics = {
      totalAttempts: progress.reduce((sum, p) => sum + p.attempts, 0),
      completed: progress.filter(p => p.status === 'COMPLETED').length,
      inProgress: progress.filter(p => p.status === 'IN_PROGRESS').length,
      averageScore: progress.filter(p => p.bestScore !== null)
        .reduce((sum, p, _, arr) => sum + (p.bestScore || 0) / arr.length, 0),
    };

    return {
      scenarios: progress.map(p => ({
        ...p,
        firstAttemptAt: p.firstAttemptAt?.toISOString() || null,
        completedAt: p.completedAt?.toISOString() || null,
      })),
      statistics,
    };
  });

  app.get('/api/users/:userId/statistics', {
    schema: {
      description: 'Get aggregated user statistics',
      tags: ['Progress'],
      params: Type.Object({
        userId: Type.String()
      }),
      response: {
        200: Type.Object({
          totalSessions: Type.Number(),
          totalFlightTime: Type.Number(),
          totalLandings: Type.Number(),
          averageScore: Type.Number(),
          bestScore: Type.Number(),
          scenariosCompleted: Type.Number(),
        })
      }
    }
  }, async (request, reply) => {
    const { userId } = request.params as { userId: string };

    const sessions = await prisma.session.findMany({
      where: { userId }
    });

    const progress = await prisma.scenarioProgress.findMany({
      where: { userId, status: 'COMPLETED' }
    });

    const totalFlightTime = sessions.reduce((sum, s) => sum + (s.duration || 0), 0);
    const scores = sessions.filter(s => s.result && typeof s.result === 'string')
      .map(s => JSON.parse(s.result))
      .filter(r => r.overallScore !== undefined)
      .map(r => r.overallScore);

    return {
      totalSessions: sessions.length,
      totalFlightTime,
      totalLandings: sessions.filter(s => s.sessionType === 'SCENARIO').length,
      averageScore: scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0,
      bestScore: scores.length > 0 ? Math.max(...scores) : 0,
      scenariosCompleted: progress.length,
    };
  });

  app.get('/api/leaderboard', {
    schema: {
      description: 'Get user rankings by score',
      tags: ['Progress'],
      querystring: Type.Object({
        limit: Type.Optional(Type.String())
      }),
      response: {
        200: LeaderboardResponseSchema
      }
    }
  }, async (request, reply) => {
    const limit = parseInt(request.query.limit || '10', 10);

    const users = await prisma.user.findMany({
      include: {
        sessions: true
      }
    });

    const rankings = users
      .map(user => {
        const scores = user.sessions
          .filter(s => s.result && typeof s.result === 'string')
          .map(s => JSON.parse(s.result))
          .filter(r => r.overallScore !== undefined)
          .map(r => r.overallScore);

        return {
          userId: user.id,
          displayName: user.displayName || user.email,
          totalSessions: user.sessions.length,
          averageScore: scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0,
          bestScore: scores.length > 0 ? Math.max(...scores) : 0,
        };
      })
      .filter(u => u.totalSessions > 0)
      .sort((a, b) => b.averageScore - a.averageScore)
      .slice(0, limit);

    return { rankings };
  });

  app.patch('/api/users/:userId/progress/:scenarioId', {
    schema: {
      description: 'Update user progress for a scenario',
      tags: ['Progress'],
      params: Type.Object({
        userId: Type.String(),
        scenarioId: Type.String()
      }),
      body: Type.Object({
        status: Type.Optional(Type.String()),
        score: Type.Optional(Type.Number())
      }),
      response: {
        200: ScenarioProgressSchema
      }
    }
  }, async (request, reply) => {
    const { userId, scenarioId } = request.params as { userId: string; scenarioId: string };
    const { status, score } = request.body as { status?: string; score?: number };

    const progress = await prisma.scenarioProgress.upsert({
      where: {
        scenarioId_userId: { scenarioId, userId }
      },
      create: {
        scenarioId,
        userId,
        status: status || 'IN_PROGRESS',
        attempts: 1,
        lastScore: score,
        bestScore: score,
        firstAttemptAt: new Date(),
      },
      update: {
        attempts: { increment: 1 },
        lastScore: score,
        bestScore: score ? undefined : undefined,
        status: status || undefined,
        completedAt: status === 'COMPLETED' ? new Date() : undefined,
      }
    });

    if (score && progress.bestScore !== null && score > progress.bestScore) {
      await prisma.scenarioProgress.update({
        where: { id: progress.id },
        data: { bestScore: score }
      });
      progress.bestScore = score;
    }

    return {
      ...progress,
      firstAttemptAt: progress.firstAttemptAt?.toISOString() || null,
      completedAt: progress.completedAt?.toISOString() || null,
    };
  });
}
