# AGENTS.md - Development Guidelines for Stratum Training Platform

This document provides essential information for agentic coding agents working in this TypeScript/Fastify codebase.

## Build/Lint/Test Commands

### Core Development Commands
```bash
# Development server (with hot reload)
npm run dev

# Build for production
npm run build

# Start production server
npm start
```

### Testing Commands
```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage report
npm run test:coverage

# Run a single test file
npm test -- path/to/file.test.ts

# Run tests matching pattern
npm test -- --testNamePattern="should handle"
```

### Code Quality Commands
```bash
# Lint TypeScript files
npm run lint

# Lint and auto-fix issues
npm run lint:fix
```

### Database Commands
```bash
# Generate Prisma client
npm run prisma:generate

# Push schema to database
npm run prisma:push

# Open Prisma Studio
npm run prisma:studio

# Seed database
npm run prisma:seed
```

## Code Style Guidelines

### TypeScript Configuration
- **Strict mode**: All TypeScript strict checks enabled (`noImplicitAny`, `strictNullChecks`, etc.)
- **Target**: ES2022
- **Module resolution**: NodeNext (ESM)
- **Source maps**: Enabled for debugging

### Import Organization
```typescript
// 1. Node.js built-ins
import { EventEmitter } from 'events';

// 2. External dependencies (alphabetical)
import { FastifyInstance } from 'fastify';
import { Type } from '@sinclair/typebox';

// 3. Local imports (relative paths, alphabetical)
import { redisService } from '../services/redis';
import { createEmptyTelemetry } from '../types/telemetry';
```

### Naming Conventions
- **Interfaces/Types**: PascalCase (`TelemetryData`, `SessionStatus`)
- **Classes**: PascalCase (`RedisService`, `ScenarioEngine`)
- **Functions/Variables**: camelCase (`createApp`, `handleRequest`)
- **Constants**: UPPER_SNAKE_CASE (`XPLANE_UDP_PORT`, `DEFAULT_TIMEOUT`)
- **Files**: kebab-case (`telemetry-types.ts`, `redis-service.ts`)
- **Directories**: kebab-case (`src/services`, `src/types`)

### Type Safety
```typescript
// ✅ Use strict typing
interface TelemetryData {
  timestamp: Date;
  position: {
    lat: number;
    lon: number;
    altMsl: number;
    altAgl: number;
  };
}

// ✅ Use union types for enums
type SessionType = 'SCENARIO' | 'FREEFLY' | 'TRAINING';

// ✅ Use generics appropriately
class RedisService<T = string> {
  async get(key: string): Promise<T | null> { /* ... */ }
}
```

### Fastify Integration
```typescript
// ✅ Use TypeBox for schema validation
const HealthResponseSchema = Type.Object({
  status: Type.String(),
  timestamp: Type.String(),
  uptime: Type.Number()
});

// ✅ Register routes with proper typing
export async function healthRoutes(app: FastifyInstance) {
  app.get('/health', {
    schema: {
      description: 'Health check endpoint',
      tags: ['Health'],
      response: { 200: HealthResponseSchema }
    }
  }, async (request, reply) => {
    return { status: 'healthy', timestamp: new Date().toISOString() };
  });
}
```

### Error Handling
```typescript
// ✅ Use try-catch for async operations
export async function processTelemetry(data: TelemetryData): Promise<void> {
  try {
    await validateTelemetry(data);
    await storeTelemetry(data);
  } catch (error) {
    app.log.error('Failed to process telemetry:', error);
    throw new Error(`Telemetry processing failed: ${error.message}`);
  }
}

// ✅ Use Fastify error handlers for HTTP errors
app.setErrorHandler((error, request, reply) => {
  if (error.code === 'P2002') { // Prisma unique constraint
    return reply.status(409).send({ error: 'Resource already exists' });
  }
  // Default error response
  reply.status(500).send({ error: 'Internal server error' });
});
```

### Async/Await Patterns
```typescript
// ✅ Always use async/await over Promises
export async function fetchScenario(id: string): Promise<Scenario> {
  const scenario = await prisma.scenario.findUnique({
    where: { id }
  });

  if (!scenario) {
    throw new Error('Scenario not found');
  }

  return scenario;
}

// ✅ Handle concurrent operations properly
export async function initializeServices(): Promise<void> {
  await Promise.all([
    redisService.connect(),
    xplaneServer.start(),
    databaseService.connect()
  ]);
}
```

### EventEmitter Usage
```typescript
// ✅ Extend EventEmitter for services
export class TelemetryService extends EventEmitter {
  async processData(data: TelemetryData): Promise<void> {
    this.emit('data', data);
    this.emit('processed', { timestamp: data.timestamp });
  }
}

// ✅ Use typed event listeners
redisService.on('connected', () => {
  app.log.info('Redis connected successfully');
});

redisService.on('error', (error: Error) => {
  app.log.error('Redis connection error:', error);
});
```

### Database (Prisma) Patterns
```typescript
// ✅ Use Prisma transactions for related operations
export async function createSession(data: SessionData): Promise<Session> {
  return await prisma.$transaction(async (tx) => {
    const session = await tx.session.create({
      data: {
        userId: data.userId,
        sessionType: data.type,
        aircraft: data.aircraft
      }
    });

    await tx.telemetrySample.create({
      data: {
        sessionId: session.id,
        // ... telemetry data
      }
    });

    return session;
  });
}

// ✅ Use proper select/include for performance
const sessions = await prisma.session.findMany({
  select: {
    id: true,
    sessionType: true,
    startTime: true,
    endTime: true
  },
  where: { userId },
  orderBy: { startTime: 'desc' }
});
```

### Testing Guidelines
```typescript
// ✅ Use Jest with TypeScript
import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';

describe('TelemetryService', () => {
  let service: TelemetryService;

  beforeEach(() => {
    service = new TelemetryService();
  });

  afterEach(async () => {
    await service.cleanup();
  });

  it('should process valid telemetry data', async () => {
    const data = createEmptyTelemetry();
    await expect(service.processData(data)).resolves.not.toThrow();
  });

  it('should emit processed event', async () => {
    const data = createEmptyTelemetry();
    const mockCallback = jest.fn();

    service.on('processed', mockCallback);
    await service.processData(data);

    expect(mockCallback).toHaveBeenCalledWith(
      expect.objectContaining({ timestamp: data.timestamp })
    );
  });
});
```

### File Structure Guidelines

```
src/
├── app.ts                    # Fastify app configuration
├── server.ts                 # Application entry point
├── config/                   # Environment and configuration
│   ├── index.ts
│   └── redis.ts
├── types/                    # TypeScript type definitions
│   ├── telemetry.ts
│   ├── session.ts
│   └── xplane.ts
├── services/                 # Business logic services
│   ├── redis.ts
│   ├── xplane/
│   └── scenario/
├── routes/                   # HTTP route handlers
│   ├── health.ts
│   ├── scenarios.ts
│   └── telemetry.ts
├── plugins/                  # Fastify plugins
│   ├── auth.ts
│   └── websocket.ts
└── utils/                    # Shared utilities
```

### Environment Variables
Required environment variables:
- `DATABASE_PROVIDER`: `postgresql`
- `DATABASE_URL`: Database connection string
- `NODE_ENV`: `development`, `test`, or `production`
- `LOG_LEVEL`: Logging level (`debug`, `info`, `warn`, `error`)
- `USE_MOCK_REDIS`: Set to `true` for in-memory Redis fallback

### Security Best Practices
- **Never commit secrets**: Use environment variables for API keys
- **Validate input**: Use TypeBox schemas for all API endpoints
- **Rate limiting**: Apply to public endpoints
- **CORS**: Configure appropriately for your deployment
- **Authentication**: Use JWT tokens with proper expiration
- **SQL injection**: Prisma prevents this, but validate inputs

### Performance Considerations
- **Redis pub/sub**: Use for real-time telemetry distribution
- **Database indexing**: Check `@@index` in Prisma schema
- **Memory management**: Clean up event listeners and timers
- **Connection pooling**: Prisma handles this automatically
- **WebSocket throttling**: Don't send updates faster than needed

### Aviation-Specific Guidelines
- **Units**: Always document units (knots, feet, degrees, meters)
- **Standards**: Follow FAA ACS (Airman Certification Standards)
- **Terminology**: Use correct aviation phraseology
- **Safety**: Code quality affects pilot training safety
- **Datarefs**: Comment X-Plane dataref paths with friendly names

### Common Pitfalls to Avoid

1. **Don't use `any` types** - TypeScript strict mode prevents this
2. **Don't commit to main directly** - Use feature branches
3. **Don't modify Prisma schema without migration** - Use `prisma db push` for dev
4. **Don't use synchronous file operations** - Keep event loop responsive
5. **Don't expose internal errors** - Use proper error responses
6. **Don't hardcode values** - Use constants or environment variables
7. **Don't forget cleanup** - Remove event listeners in services

### Debugging Tips

```bash
# Check TypeScript compilation
npm run build

# Debug specific test
npm test -- --verbose path/to/test.test.ts

# Check database connection
npm run prisma:studio

# Monitor Redis (if running)
redis-cli monitor

# View API documentation
# Visit http://localhost:3001/docs when running
```

### Code Review Checklist

- [ ] TypeScript strict mode compliant
- [ ] Proper error handling with try/catch
- [ ] Fastify schemas defined for all routes
- [ ] Database operations use transactions where appropriate
- [ ] Event listeners cleaned up properly
- [ ] Tests written and passing
- [ ] No console.log in production code
- [ ] Environment variables used for configuration
- [ ] JSDoc comments for public APIs
- [ ] Imports organized correctly
- [ ] Naming conventions followed

Remember: This is a flight training system. Code quality directly impacts pilot safety and learning effectiveness.