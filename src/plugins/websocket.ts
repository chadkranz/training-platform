// WebSocket support plugin for Fastify

import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import fp from 'fastify-plugin';
import websocket from '@fastify/websocket';

const websocketPlugin: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  await fastify.register(websocket, {
    options: {
      maxPayload: 1048576 // 1MB max message size
    }
  });
};

export default fp(websocketPlugin, {
  name: 'websocket'
});
