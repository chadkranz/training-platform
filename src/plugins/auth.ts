// JWT authentication plugin for Fastify

import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import fp from 'fastify-plugin';
import jwt from '@fastify/jwt';

const authPlugin: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  // Register JWT plugin
  await fastify.register(jwt, {
    secret: process.env.JWT_SECRET || 'default-secret-change-in-production',
    sign: {
      expiresIn: '15m'
    }
  });

  // Decorate fastify with authenticate method
  fastify.decorate('authenticate', async function (request: any, reply: any) {
    try {
      await request.jwtVerify();
    } catch (err) {
      reply.status(401).send({ error: 'Unauthorized' });
    }
  });

  // Decorate for optional authentication (doesn't fail if no token)
  fastify.decorate('optionalAuthenticate', async function (request: any, reply: any) {
    try {
      if (request.headers.authorization) {
        await request.jwtVerify();
      }
    } catch (err) {
      // Ignore errors for optional auth
    }
  });
};

export default fp(authPlugin, {
  name: 'auth'
});

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: any, reply: any) => Promise<void>;
    optionalAuthenticate: (request: any, reply: any) => Promise<void>;
  }

  interface FastifyRequest {
    user?: {
      sub: string;
      [key: string]: unknown;
    };
  }
}
