// Health check routes

import { FastifyInstance } from 'fastify';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function healthRoutes(app: FastifyInstance) {
  // Basic health check
  app.get('/health', async () => {
    return {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: process.env.NODE_ENV || 'development'
    };
  });

  // Readiness check (for load balancers)
  app.get('/ready', async (request, reply) => {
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

  // Liveness check (for Kubernetes)
  app.get('/live', async () => {
    return {
      status: 'alive'
    };
  });

  // Version info
  app.get('/version', async () => {
    return {
      version: '1.0.0',
      name: 'stratum-training-platform',
      node: process.version
    };
  });
}
