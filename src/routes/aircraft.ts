// Aircraft routes

import { FastifyInstance } from 'fastify';
import { Type } from '@sinclair/typebox';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const VSpeedsSchema = Type.Object({
  vS0: Type.Number(),
  vS1: Type.Number(),
  vX: Type.Number(),
  vY: Type.Number(),
  vGlide: Type.Number(),
  vFe: Type.Number(),
  vNo: Type.Number(),
  vNe: Type.Number()
});

const FlapPositionsSchema = Type.Object({
  position1: Type.Number(),
  position2: Type.Number(),
  position3: Type.Number(),
  positionFull: Type.Number()
});

const ApproachSpeedsSchema = Type.Object({
  vRef: Type.Number(),
  vApp: Type.Number()
});

const WeightsSchema = Type.Object({
  empty: Type.Number(),
  maxTakeoff: Type.Number(),
  maxLanding: Type.Number(),
  usefulLoad: Type.Number(),
  fuelCapacity: Type.Number()
});

const PerformanceSchema = Type.Object({
  cruiseSpeed: Type.Number(),
  cruiseAltitude: Type.Number(),
  range: Type.Number(),
  rateOfClimb: Type.Number(),
  takeoffDistance: Type.Number(),
  landingDistance: Type.Number()
});

const AircraftProfileSchema = Type.Object({
  id: Type.String(),
  aircraftType: Type.String(),
  displayName: Type.String(),
  vSpeeds: Type.Optional(VSpeedsSchema),
  flapPositions: Type.Optional(FlapPositionsSchema),
  approachSpeeds: Type.Optional(ApproachSpeedsSchema),
  weights: Type.Optional(WeightsSchema),
  performance: Type.Optional(PerformanceSchema)
});

const ListAircraftResponseSchema = Type.Object({
  aircraft: Type.Array(AircraftProfileSchema)
});

const AircraftParamsSchema = Type.Object({
  type: Type.String()
});

export async function aircraftRoutes(app: FastifyInstance) {
  app.get('/api/aircraft', {
    schema: {
      description: 'List all aircraft profiles',
      tags: ['Aircraft'],
      response: {
        200: ListAircraftResponseSchema
      }
    }
  }, async (request, reply) => {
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

  app.get('/api/aircraft/:type', {
    schema: {
      description: 'Get a single aircraft profile by type',
      tags: ['Aircraft'],
      params: AircraftParamsSchema,
      response: {
        200: AircraftProfileSchema,
        404: Type.Object({ error: Type.String() })
      }
    }
  }, async (request, reply) => {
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
