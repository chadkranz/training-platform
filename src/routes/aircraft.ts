// Aircraft routes

import { FastifyInstance } from 'fastify';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function aircraftRoutes(app: FastifyInstance) {
  // List all aircraft profiles
  app.get('/api/aircraft', async (request, reply) => {
    const profiles = await prisma.aircraftProfile.findMany({
      orderBy: { aircraftType: 'asc' }
    });

    return {
      aircraft: profiles.map(p => ({
        id: p.id,
        aircraftType: p.aircraftType,
        displayName: p.displayName,
        vSpeeds: p.vSpeeds ? JSON.parse(p.vSpeeds) : null,
        flapPositions: p.flapPositions ? JSON.parse(p.flapPositions) : null,
        approachSpeeds: p.approachSpeeds ? JSON.parse(p.approachSpeeds) : null,
        weights: p.weights ? JSON.parse(p.weights) : null,
        performance: p.performance ? JSON.parse(p.performance) : null
      }))
    };
  });

  // Get single aircraft profile
  app.get('/api/aircraft/:type', async (request, reply) => {
    const { type } = request.params as { type: string };

    const profile = await prisma.aircraftProfile.findUnique({
      where: { aircraftType: type }
    });

    if (!profile) {
      return reply.status(404).send({ error: 'Aircraft profile not found' });
    }

    return {
      id: profile.id,
      aircraftType: profile.aircraftType,
      displayName: profile.displayName,
      vSpeeds: profile.vSpeeds ? JSON.parse(profile.vSpeeds) : null,
      flapPositions: profile.flapPositions ? JSON.parse(profile.flapPositions) : null,
      approachSpeeds: profile.approachSpeeds ? JSON.parse(profile.approachSpeeds) : null,
      weights: profile.weights ? JSON.parse(profile.weights) : null,
      performance: profile.performance ? JSON.parse(profile.performance) : null
    };
  });
}
