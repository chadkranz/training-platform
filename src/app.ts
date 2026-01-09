// Fastify application entry point configuration

import Fastify, { FastifyInstance, FastifyPluginAsync } from 'fastify';
import corsPlugin from './plugins/cors';
import swaggerPlugin from './plugins/swagger';
import websocketPlugin from './plugins/websocket';
import authPlugin from './plugins/auth';
import { xplaneServer } from './services/xplane';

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

  // Start X-Plane UDP server
  app.addHook('onReady', async () => {
    try {
      await xplaneServer.start();
      app.log.info('[App] X-Plane UDP server started');
    } catch (err) {
      app.log.warn(err, '[App] X-Plane UDP server failed to start');
    }

    xplaneServer.on('error', (err) => {
      app.log.warn(err, '[App] X-Plane UDP server error');
    });
  });

  // Stop X-Plane UDP server on close
  app.addHook('onClose', async () => {
    await xplaneServer.stop();
  });

  // Register plugins
  await app.register(corsPlugin);
  await app.register(swaggerPlugin);
  await app.register(websocketPlugin);
  await app.register(authPlugin);

  // Register routes
  const authRoutes = (await import('./routes/auth.js')).authRoutes;
  await authRoutes(app);

  const scenariosRoutes = (await import('./routes/scenarios.js')).scenariosRoutes;
  await scenariosRoutes(app);

  const sessionsRoutes = (await import('./routes/sessions.js')).sessionsRoutes;
  await sessionsRoutes(app);

  const usersRoutes = (await import('./routes/users.js')).usersRoutes;
  await usersRoutes(app);

  const aircraftRoutes = (await import('./routes/aircraft.js')).aircraftRoutes;
  await aircraftRoutes(app);

  const healthRoutes = (await import('./routes/health.js')).healthRoutes;
  await healthRoutes(app);

  const telemetryRoutes = (await import('./routes/telemetry.js')).telemetryRoutes;
  await telemetryRoutes(app);

  const progressRoutes = (await import('./routes/progress.js')).progressRoutes;
  await progressRoutes(app);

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
    return;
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
