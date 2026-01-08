// Swagger/OpenAPI documentation plugin for Fastify

import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import fp from 'fastify-plugin';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';

const swaggerPlugin: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  await fastify.register(swagger, {
    openapi: {
      info: {
        title: 'Stratum Training Platform API',
        description: 'X-Plane Flight Training System API Documentation',
        version: '1.0.0'
      },
      servers: [
        { url: 'http://localhost:3001', description: 'Local Development' },
        { url: 'https://api.stratum.training', description: 'Production' }
      ],
      tags: [
        { name: 'Authentication', description: 'User authentication endpoints' },
        { name: 'Scenarios', description: 'Training scenarios' },
        { name: 'Sessions', description: 'Training sessions' },
        { name: 'Users', description: 'User management' },
        { name: 'Aircraft', description: 'Aircraft profiles' },
        { name: 'Telemetry', description: 'Flight telemetry' },
        { name: 'Health', description: 'Health check endpoints' }
      ],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT'
          }
        }
      }
    }
  });

  await fastify.register(swaggerUi, {
    routePrefix: '/docs',
    uiConfig: {
      docExpansion: 'list',
      deepLinking: true,
      defaultModelsExpandDepth: 3
    },
    staticCSP: true
  });
};

export default fp(swaggerPlugin, {
  name: 'swagger'
});
