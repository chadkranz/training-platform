// Health check routes

import { FastifyInstance } from 'fastify';
import { Type } from '@sinclair/typebox';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const HealthResponseSchema = Type.Object({
  status: Type.String(),
  timestamp: Type.String(),
  uptime: Type.Number(),
  environment: Type.String()
});

const ReadyResponseSchema = Type.Object({
  status: Type.String(),
  checks: Type.Record(Type.String(), Type.Boolean())
});

const LiveResponseSchema = Type.Object({
  status: Type.String()
});

const VersionResponseSchema = Type.Object({
  version: Type.String(),
  name: Type.String(),
  node: Type.String()
});

export async function healthRoutes(app: FastifyInstance) {
  app.get('/health', {
    schema: {
      description: 'Basic health check endpoint',
      tags: ['Health'],
      response: {
        200: HealthResponseSchema
      }
    }
  }, async () => {
    return {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: process.env.NODE_ENV || 'development'
    };
  });

  app.get('/ready', {
    schema: {
      description: 'Readiness check for load balancers',
      tags: ['Health'],
      response: {
        200: ReadyResponseSchema,
        503: ReadyResponseSchema
      }
    }
  }, async (request, reply) => {
    const checks: Record<string, boolean> = {
      database: false
    };

    try {
      await prisma.$queryRaw`SELECT 1`;
      checks.database = true;
    } catch (error) {
      app.log.error('Database health check failed:', error);
    }

    const allHealthy = Object.values(checks).every(v => v);

    if (allHealthy) {
      return {
        status: 'ready',
        checks
      };
    }

    return reply.status(503).send({
      status: 'not ready',
      checks
    });
  });

  app.get('/live', {
    schema: {
      description: 'Liveness check for Kubernetes',
      tags: ['Health'],
      response: {
        200: LiveResponseSchema
      }
    }
  }, async () => {
    return {
      status: 'alive'
    };
  });

  // Version info
  app.get('/version', {
    schema: {
      description: 'API version information',
      tags: ['Health'],
      response: {
        200: VersionResponseSchema
      }
    }
  }, async () => {
    return {
      version: '1.0.0',
      name: 'stratum-training-platform',
      node: process.version
    };
  });
}
