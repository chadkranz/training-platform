import { FastifyInstance } from 'fastify';
import { Type } from '@sinclair/typebox';
import { xplaneServer } from '../services/xplane';
import { TelemetryData } from '../types/telemetry';

const TelemetryResponseSchema = Type.Object({
  connected: Type.Boolean(),
  timestamp: Type.String(),
  data: Type.Object({
    position: Type.Object({
      lat: Type.Number(),
      lon: Type.Number(),
      altMsl: Type.Number(),
      altAgl: Type.Number(),
      roll: Type.Number(),
      pitch: Type.Number(),
      heading: Type.Number(),
    }),
    speed: Type.Object({
      groundspeed: Type.Number(),
      trueAirspeed: Type.Number(),
      indicatedAirspeed: Type.Number(),
      vvi: Type.Number(),
    }),
    controls: Type.Object({
      throttle: Type.Number(),
      flaps: Type.Number(),
      elevatorTrim: Type.Number(),
      rudder: Type.Number(),
      prop: Type.Number(),
      mixture: Type.Number(),
      rpm: Type.Number(),
      fuelFlow: Type.Number(),
    }),
    gear: Type.Object({
      gearDeflection: Type.Number(),
    }),
    environment: Type.Object({
      windSpeed: Type.Number(),
      windDirection: Type.Number(),
      temperature: Type.Number(),
    }),
  }),
});

const StatusResponseSchema = Type.Object({
  connected: Type.Boolean(),
  lastUpdate: Type.String(),
  uptime: Type.Number(),
});

export async function telemetryRoutes(app: FastifyInstance) {
  app.get('/api/telemetry', {
    schema: {
      description: 'Get current telemetry data from X-Plane',
      tags: ['Telemetry'],
      response: {
        200: TelemetryResponseSchema
      }
    }
  }, async () => {
    const data = xplaneServer.getTelemetry();
    return {
      connected: xplaneServer.isConnected(),
      timestamp: data.timestamp.toISOString(),
      data: {
        position: data.position,
        speed: data.speed,
        controls: data.controls,
        gear: data.gear,
        environment: data.environment,
      },
    };
  });

  app.get('/api/telemetry/status', {
    schema: {
      description: 'Get X-Plane connection status',
      tags: ['Telemetry'],
      response: {
        200: StatusResponseSchema
      }
    }
  }, async () => {
    const data = xplaneServer.getTelemetry();
    return {
      connected: xplaneServer.isConnected(),
      lastUpdate: data.timestamp.toISOString(),
      uptime: process.uptime(),
    };
  });

  app.get('/api/telemetry/ws', {
    schema: {
      description: 'WebSocket endpoint for real-time telemetry',
      tags: ['Telemetry']
    }
  }, async (request, reply) => {
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    });

    const unsubscribe = xplaneServer.onTelemetry((data) => {
      reply.raw.write(`data: ${JSON.stringify(data)}\n\n`);
    });

    request.raw.on('close', () => {
      unsubscribe();
    });
  });
}
