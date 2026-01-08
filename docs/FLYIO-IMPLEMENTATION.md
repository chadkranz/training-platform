# Stratum Flight Training System - Fly.io Implementation Guide

> **Purpose:** This document provides a complete Fly.io implementation guide for the Stratum Flight Training System. Use this to obtain Fly.io infrastructure quotes and compare with alternative deployment options.

---

## Table of Contents

1. [System Overview](#system-overview)
2. [Architecture Decision Points](#architecture-decision-points)
3. [Fly.io Services Required](#flyio-services-required)
4. [Application Configuration](#application-configuration)
5. [Database Architecture](#database-architecture)
6. [Volume Management](#volume-management)
7. [Secrets and Configuration](#secrets-and-configuration)
8. [Monitoring and Observability](#monitoring-and-observability)
9. [Cost Considerations](#cost-considerations)
10. [Implementation Timeline](#implementation-timeline)
11. [Comparison with Alternative Platforms](#comparison-with-alternative-platforms)

---

## System Overview

### Current System

The Stratum Flight Training System integrates with X-Plane flight simulator to provide:
- Real-time flight telemetry capture
- Training scenario execution and guidance
- Landing and maneuver scoring
- Session recording and playback
- AI-powered debrief analysis

### Cloud Requirements (Phase 2+)

| Requirement | Description |
|-------------|-------------|
| **Scenario Catalog** | Browse and import training scenarios |
| **User Authentication** | Email/password and Microsoft Entra SSO |
| **User Data Sync** | Progress across devices |
| **API Endpoints** | RESTful API for dashboard and catalog |

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│ FLY.IO PLATFORM                                                 │
│                                                                  │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ FLY PROXY (Edge)                                        │   │
│  │ • Global Anycast                                        │   │
│  │ • TLS termination                                       │   │
│  │ • Automatic health checks                               │   │
│  └─────────────────────────────────────────────────────────┘   │
│                              │                                   │
│                    ┌─────────┴─────────┐                        │
│                    ▼                   ▼                        │
│  ┌─────────────────────────┐  ┌─────────────────────────┐     │
│  │ App: stratum-api        │  │ App: stratum-catalog    │     │
│  │ • Region: iad (primary) │  │ • Region: iad           │     │
│  │ • Scale: 2-10 instances │  │ • Scale: 1-2 instances  │     │
│  │ • HTTP: 3001            │  │ • HTTP: 3002            │     │
│  └─────────────────────────┘  └─────────────────────────┘     │
│                    │                   │                        │
│                    ▼                   ▼                        │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ FLY POSTGRES                                             │   │
│  │ • HA with replicas                                      │   │
│  │ • Daily backups                                         │   │
│  │ • Region: iad                                           │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                  │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ FLY VOLUMES                                             │   │
│  │ • scenarios (scenarios/*.json)                          │   │
│  │ • backups (database dumps)                              │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
        │                                    │
        │ HTTPS (:443)                      │ HTTPS (:443)
        ▼                                    ▼
┌─────────────────────┐            ┌─────────────────────┐
│ User Browser        │            │ Svelte Dashboard    │
│ • Catalog UI        │            │ • Progress tracking │
│ • Scenario import   │            │ • Session review    │
└─────────────────────┘            └─────────────────────┘
```

---

## Architecture Decision Points

### Decision 1: Application Structure

| Option | Approach | Pros | Cons |
|--------|----------|------|------|
| **A** | Single app (API + catalog) | Simpler deployment | Less scalable |
| **B** | Separate apps (recommended) | Independent scaling | More complex ops |

**Recommendation:** Separate apps for API and catalog.

### Decision 2: Database Strategy

| Option | Approach | Pros | Cons |
|--------|----------|------|------|
| **A** | Fly Postgres | Managed, HA | Fixed pricing |
| **B** | Neon (external) | Serverless | External dependency |
| **C** | Self-hosted on Fly | Full control | Operational overhead |

**Recommendation:** Fly Postgres for simplicity and managed operations.

### Decision 3: Authentication

| Option | Approach | Pros | Cons |
|--------|----------|------|------|
| **A** | Auth0 | Enterprise SSO | Vendor lock-in |
| **B** | Custom (Prisma + JWT) | Full control | Security burden |
| **C** | Supabase Auth | Works with DB | Additional service |

**Recommendation:** Auth0 for production, custom for demo (per migration plan).

### Decision 4: File Storage

| Option | Approach | Pros | Cons |
|--------|----------|------|------|
| **A** | Fly Volumes | Persistent, fast | Region-bound |
| **B** | S3 (external) | Durable, global | Additional cost |
| **C** | Tigris (Fly.io) | Native integration | New service |

**Recommendation:** Fly Volumes for scenarios, S3 for backups.

---

## Fly.io Services Required

### Core Services

| Service | Configuration | Monthly Cost (Est.) |
|---------|---------------|---------------------|
| **stratum-api** | 2-10 VMs, shared-cpu-1x, 1GB RAM | $15-75/VM/month |
| **stratum-catalog** | 1-2 VMs, shared-cpu-1x, 512MB RAM | $15-30/VM/month |
| **Fly Postgres** | Single node (starter) | $28/month |
| **Fly Postgres** | Single node (pro) | $70/month |
| **Fly Postgres** | HA (3 nodes) | $150/month |
| **Fly Volume** | 10GB for scenarios | $4/month |
| **Fly Volume** | 50GB for backups | $20/month |

### Estimated Monthly Costs (Production)

| Tier | Configuration | Monthly Cost |
|------|---------------|--------------|
| **Development** | 1 API VM + 1 Catalog VM + Starter PG | $80-120 |
| **Production (Single-AZ)** | 2 API VMs + 1 Catalog VM + Pro PG | $180-250 |
| **Production (HA)** | 4 API VMs + 2 Catalog VMs + HA PG | $400-550 |

### Additional Services

| Service | Purpose | Cost |
|---------|---------|------|
| **Tigris (optional)** | Object storage for backups | Pay-per-use |
| **Fly Machine** | Background workers | $0.10/VM-hour |
| **Fly Redis (beta)** | Session caching | Pay-per-use |

---

## Application Configuration

### fly.toml (API)

```toml
# fly.toml - stratum-api
app = "stratum-api"
primary_region = "iad"

[build]

[http_service]
  internal_port = 3001
  force_https = true
  auto_stop_machines = false
  min_machines_running = 1

[[vm]]
  size = "shared-cpu-1x"
  memory = "1gb"
  cpus = 1
  cpu_kind = "shared"

[env]
  NODE_ENV = "production"
  LOG_LEVEL = "info"
  PORT = "3001"

# Health check
[[http_service.checks]]
  interval = "30s"
  timeout = "10s"
  grace_period = "5s"
  method = "GET"
  path = "/health"
```

### fly.toml (Catalog)

```toml
# fly.toml - stratum-catalog
app = "stratum-catalog"
primary_region = "iad"

[build]

[http_service]
  internal_port = 3002
  force_https = true
  auto_stop_machines = false
  min_machines_running = 1

[[vm]]
  size = "shared-cpu-1x"
  memory = "512mb"
  cpus = 1
  cpu_kind = "shared"

[env]
  NODE_ENV = "production"
  LOG_LEVEL = "info"
  PORT = "3002"
```

### Auto-Scaling Configuration

```json
{
  "autoscaler": {
    "min_machines": 2,
    "max_machines": 10,
    "rules": [
      {
        "metric": "cpu_percent",
        "target": 70,
        "scale_up_delta": 2,
        "scale_down_delta": 1,
        "min_machines_running": 60
      }
    ]
  }
}
```

### Dockerfile

```dockerfile
# Dockerfile
FROM node:20-alpine AS builder

WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./

EXPOSE 3001

CMD ["node", "dist/server.js"]
```

---

## Database Architecture

### Fly Postgres Configuration

```bash
# Create database
fly postgres create --name stratum-db --region iad --initial-cluster-size 1

# Attach to app
fly postgres attach stratum-db --app stratum-api

# Check status
fly postgres status -a stratum-db
```

### Prisma Schema

```prisma
// prisma/schema.prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model User {
  id            String    @id @default(cuid())
  email         String    @unique
  displayName   String?
  provider      String    @default("basic")
  createdAt     DateTime  @default(now())
  lastLogin     DateTime?
  sessions      Session[]
}

model Session {
  id            String    @id @default(cuid())
  userId        String?
  sessionType   String
  scenarioId    String?
  startTime     DateTime
  endTime       DateTime?
  duration      Float?
  aircraft      String?
  airport       String?
  runway        String?
  conditions    String?
  result        String?
  metrics       String?
  createdAt     DateTime  @default(now())
  user          User?     @relation(fields: [userId], references: [id])
}

model Scenario {
  id          String   @id
  name        String
  category    String
  description String?
  content     String
  version     Int      @default(1)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
}
```

### Database Connection Pooling

```typescript
// For high-traffic scenarios, consider connection pooling
// Option 1: PgBouncer (run as sidecar)
// Option 2: Prisma connection pooling
// Option 3: RDS Proxy (if using AWS)

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL
    }
  },
  // Connection pooling for production
  __internal: {
    engine: {
      // Allow more connections in pool
    }
  }
});
```

---

## Volume Management

### Create Volume for Scenarios

```bash
# Create volume in primary region
fly volumes create scenarios --size 10 --region iad

# Check volume
fly volumes list
```

### Mount Volume in App

```toml
# fly.toml - add volume mount
[mounts]
  source = "scenarios"
  destination = "/app/scenarios"
```

### Volume Backup Strategy

```bash
# Create snapshot
fly volumes snapshots create <volume-id>

# Restore from snapshot
fly volumes snapshots restore <snapshot-id> --volume <volume-id>
```

### Sync Strategy (Production)

```typescript
// Background job to sync scenarios from S3/Tigris
async function syncScenarios() {
  const s3Files = await s3.listObjects('scenarios');
  const localFiles = fs.readdirSync('/app/scenarios');
  
  for (const file of s3Files) {
    if (!localFiles.includes(file)) {
      await downloadFromS3(file);
    }
  }
}
```

---

## Secrets and Configuration

### Secrets Management

```bash
# Set secrets
fly secrets set DATABASE_URL="postgresql://..."
fly secrets set JWT_SECRET="$(openssl rand -base64 32)"
fly secrets set AUTH_PROVIDER="auth0"
fly secrets set AUTH0_DOMAIN="your-domain.auth0.com"
fly secrets set AUTH0_CLIENT_ID="..."
fly secrets set AUTH0_CLIENT_SECRET="..."

# List secrets
fly secrets list -a stratum-api

# Reference in code
const dbUrl = process.env.DATABASE_URL;
```

### Environment-Specific Config

```bash
# Production
fly secrets set NODE_ENV=production
fly secrets set LOG_LEVEL=info

# Staging
fly secrets set NODE_ENV=staging
fly secrets set LOG_LEVEL=debug
```

### fly.toml Environment

```toml
[env]
  NODE_ENV = "production"
  # Other environment variables that are safe to commit
```

---

## Monitoring and Observability

### Health Checks

```toml
[[http_service.checks]]
  interval = "30s"
  timeout = "10s"
  grace_period = "5s"
  method = "GET"
  path = "/health"
```

### Application Health Endpoint

```typescript
// src/routes/health.ts
import { FastifyInstance } from 'fastify';

export async function healthRoutes(app: FastifyInstance) {
  app.get('/health', async (request, reply) => {
    const prisma = app.prisma;
    
    try {
      // Check database connection
      await prisma.$queryRaw`SELECT 1`;
      
      return { status: 'healthy', timestamp: new Date().toISOString() };
    } catch (error) {
      return reply.status(503).send({
        status: 'unhealthy',
        error: error.message
      });
    }
  });
  
  app.get('/ready', async (request, reply) => {
    // Check all dependencies
    const checks = {
      database: false,
      cache: false
    };
    
    try {
      await prisma.$queryRaw`SELECT 1`;
      checks.database = true;
    } catch {}
    
    if (checks.database) {
      return { status: 'ready', checks };
    }
    
    return reply.status(503).send({ status: 'not ready', checks });
  });
}
```

### Logging

```typescript
// Use pino (Fastify's default logger)
const app = Fastify({
  logger: {
    level: process.env.LOG_LEVEL || 'info',
    transport: process.env.NODE_ENV === 'development' ? {
      target: 'pino-pretty',
      options: { colorize: true }
    } : undefined
  }
});

// Logs are automatically captured by Fly.io
```

### Metrics (Optional)

```typescript
// Install: npm install prom-client
import { Registry, Counter, collectDefaultMetrics } from 'prom-client';

const register = new Registry();
collectDefaultMetrics({ register });

// Custom metrics
const httpRequests = new Counter({
  name: 'http_requests_total',
  help: 'Total HTTP requests',
  labelNames: ['method', 'path', 'status'],
  registers: [register]
});

app.addHook('onResponse', (request, reply) => {
  httpRequests.inc({
    method: request.method,
    path: request.routeOptions?.config?.url || 'unknown',
    status: reply.statusCode
  });
});
```

---

## Cost Considerations

### Monthly Cost Breakdown

| Component | Configuration | Monthly Cost |
|-----------|---------------|--------------|
| **API VMs** | 2x shared-cpu-1x, 1GB | $30-60 |
| **Catalog VM** | 1x shared-cpu-1x, 512MB | $15-20 |
| **Fly Postgres** | Starter node | $28 |
| **Fly Postgres** | Pro node | $70 |
| **Fly Postgres** | HA (3 nodes) | $150 |
| **Volume (scenarios)** | 10GB | $4 |
| **Volume (backups)** | 50GB | $20 |
| **IP Addresses** | 2x | $4 |

**Total (Single-AZ): $97-182/month**

**Total (HA): $220-360/month**

### Cost Optimization

| Strategy | Savings |
|----------|---------|
| Auto-scale to 1 instance during low traffic | 30-40% |
| Use spot instances (non-production) | 50-70% |
| Right-size VMs based on metrics | 20-30% |

### One-Time Costs

| Item | Cost |
|------|------|
| Initial setup and configuration | $1,000-3,000 |
| Migration scripts | $1,000-2,000 |
| Testing and validation | $500-1,500 |

---

## Implementation Timeline

### Phase 1: Foundation (1 week)

| Day | Tasks |
|-----|-------|
| 1-2 | Fly.io account setup, CLI configuration |
| 3-4 | Deploy API and catalog apps |
| 5 | Fly Postgres setup and schema deployment |

### Phase 2: Integration (1 week)

| Day | Tasks |
|-----|-------|
| 1-2 | Configure secrets and environment variables |
| 3-4 | Integrate authentication (Auth0 or custom) |
| 5 | Connect to database, verify data flow |

### Phase 3: Storage and CDN (3-4 days)

| Day | Tasks |
|-----|-------|
| 1-2 | Set up volumes for scenarios |
| 3 | Configure Tigris or S3 for backups |
| 4 | CDN configuration (if using external CDN) |

### Phase 4: Monitoring and Tuning (3-4 days)

| Day | Tasks |
|-----|-------|
| 1 | Configure health checks and alerts |
| 2-3 | Set up logging and monitoring |
| 4 | Performance tuning based on metrics |

### Total Estimated Timeline: 3-4 weeks

| Phase | Duration | Effort |
|-------|----------|--------|
| Foundation | 1 week | Part-time |
| Integration | 1 week | Part-time |
| Storage | 3-4 days | Part-time |
| Monitoring | 3-4 days | Part-time |
| **Total** | **3-4 weeks** | **~1 part-time engineer** |

---

## Comparison with Alternative Platforms

| Factor | Fly.io (This Guide) | AWS | Heroku | DigitalOcean |
|--------|---------------------|-----|--------|--------------|
| **Setup complexity** | Low | High | Low | Medium |
| **Learning curve** | Low | Steep | Low | Medium |
| **Cost (production)** | $100-350/mo | $500-800/mo | $500-700/mo | $200-400/mo |
| **Time to deploy** | 2-4 weeks | 8-11 weeks | 2-3 weeks | 4-5 weeks |
| **Postgres management** | Built-in | Manual RDS | Add-on | Manual |
| **Edge network** | Global Anycast | CloudFront | Cloud CDN | Basic |
| **Auto-scaling** | Simple | Complex | Add-on | Basic |
| **Volume storage** | Native | EFS | Add-on | Block Storage |
| **Vendor lock-in** | Low | High | High | Medium |

### When Fly.io Makes Sense

- Small to medium teams without dedicated DevOps
- Fast deployment timeline
- Cost-conscious projects
- PostgreSQL-centric applications
- Global audience needing edge presence

### When AWS Makes Sense

- Enterprise requirements
- Complex compliance needs
- Existing AWS infrastructure
- Multi-cloud strategy
- Dedicated DevOps team

---

## Appendix A: Fly.io Commands Reference

```bash
# Application Management
fly apps create stratum-api
fly apps create stratum-catalog
fly deploy -a stratum-api
fly deploy -a stratum-catalog
fly status -a stratum-api
fly scale count 4 -a stratum-api

# Database
fly postgres create --name stratum-db --region iad
fly postgres attach stratum-db --app stratum-api
fly postgres status -a stratum-db

# Volumes
fly volumes create scenarios --size 10 --region iad
fly volumes list

# Secrets
fly secrets set KEY=value -a stratum-api
fly secrets list -a stratum-api

# Monitoring
fly logs -a stratum-api
fly metrics -a stratum-api

# Machines
fly machine list -a stratum-api
fly machine stop <machine-id>
```

---

## Appendix B: Application Health Endpoints

```typescript
// src/routes/health.ts
export async function healthRoutes(app: FastifyInstance) {
  // Basic health check
  app.get('/health', async () => ({
    status: 'healthy',
    timestamp: new Date().toISOString()
  }));
  
  // Readiness check (for load balancers)
  app.get('/ready', async (request, reply) => {
    try {
      // Check database
      await app.prisma.$queryRaw`SELECT 1`;
      
      return { status: 'ready' };
    } catch (error) {
      return reply.status(503).send({
        status: 'not ready',
        error: error.message
      });
    }
  });
  
  // Liveness check (for Kubernetes)
  app.get('/live', async () => ({
    status: 'alive'
  }));
}
```

---

## Appendix C: Required Environment Variables

```env
# Required for all environments
NODE_ENV=production
PORT=3001  # API or 3002 for catalog
DATABASE_URL=postgresql://...
LOG_LEVEL=info

# Authentication
AUTH_PROVIDER=auth0  # or "basic" for demo
AUTH0_DOMAIN=your-domain.auth0.com
AUTH0_CLIENT_ID=...
AUTH0_CLIENT_SECRET=...
JWT_SECRET=...

# Storage (optional)
S3_BUCKET=stratum-storage
S3_REGION=us-east-1
S3_ACCESS_KEY_ID=...
S3_SECRET_ACCESS_KEY=...

# External Services
GEMINI_API_KEY=...
```

---

## Appendix D: Security Checklist

- [ ] Secrets stored in Fly.io Secrets Manager
- [ ] TLS enabled (automatic with Fly Proxy)
- [ ] Health checks configured
- [ ] Auto-scaling limits set
- [ ] Database backups enabled
- [ ] Volume snapshots configured
- [ ] Monitoring and alerts set up
- [ ] Rate limiting enabled on API
- [ ] Input validation on all endpoints
- [ ] CORS configured properly

---

## Document Information

| Field | Value |
|-------|-------|
| Version | 1.0 |
| Last Updated | 2026-01-08 |
| Prepared For | Fly.io Implementation Quote Request |
| Status | Ready for Review |

---

## Related Documentation

- `docs/MIGRATION-PLAN.md` - Application migration plan
- `docs/ARCHITECTURE-OVERVIEW.md` - System architecture
- `docs/AWS-IMPLEMENTATION.md` - AWS comparison
- `docs/SYSTEM-ARCHITECTURE.md` - Current system details
