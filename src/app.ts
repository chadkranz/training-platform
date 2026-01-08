// Fastify application entry point configuration

import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import corsPlugin from './plugins/cors';
import swaggerPlugin from './plugins/swagger';
import websocketPlugin from './plugins/websocket';
import authPlugin from './plugins/auth';

export async function createApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: process.env.LOG_LEVEL || 'info',
      transport: process.env.NODE_ENV === 'development' ? {
        target: 'pino-pretty',
        options: {
          colorize: true
        }
      } : undefined
    }
  });

  // Register plugins
  await app.register(corsPlugin);
  await app.register(swaggerPlugin);
  await app.register(websocketPlugin);
  await app.register(authPlugin);

  // Register routes
  await app.register(import('./routes/auth'), { prefix: '/api' });
  await app.register(import('./routes/scenarios'), { prefix: '/api' });
  await app.register(import('./routes/sessions'), { prefix: '/api' });
  await app.register(import('./routes/users'), { prefix: '/api' });
  await app.register(import('./routes/aircraft'), { prefix: '/api' });
  await app.register(import('./routes/health'), { prefix: '/api' });

  // Error handler
  app.setErrorHandler((error, request, reply) => {
    app.log.error(error);

    // Prisma errors
    if (error.code === 'P2002') {
      return reply.status(409).send({
        error: 'Conflict',
        message: 'A record with this value already exists'
      });
    }

    if (error.code === 'P2025') {
      return reply.status(404).send({
        error: 'Not Found',
        message: 'Record not found'
      });
    }

    // Validation errors
    if (error.validation) {
      return reply.status(400).send({
        error: 'Validation Error',
        message: error.message,
        details: error.validation
      });
    }

    // Default error response
    reply.status(error.statusCode || 500).send({
      error: error.name || 'Internal Server Error',
      message: error.message || 'An unexpected error occurred'
    });
  });

  // Not found handler
  app.setNotFoundHandler((request, reply) => {
    reply.status(404).send({
      error: 'Not Found',
      message: `Route ${request.method} ${request.url} not found`
    });
  });

  return app;
}
