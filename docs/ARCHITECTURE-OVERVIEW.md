# Stratum Flight Training System - Architecture Overview

## Executive Summary

This document analyzes the current codebase architecture and contrasts it with the planned migration to a modern, scalable architecture. The migration addresses critical technical debt while enabling future features like cloud sync, vendor marketplaces, and enterprise authentication.

---

## Current State Analysis

### System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│ CURRENT ARCHITECTURE (as-is)                                    │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │ X-PLANE + FlyWithLua                                      │  │
│  │ • UDP ports 49000-49007 for control                      │  │
│  │ • Web API port 8086 for telemetry                        │  │
│  │ • Lua scripts for HUD, TTS, failures                     │  │
│  └───────────────────────────────────────────────────────────┘  │
│                              │                                   │
│         UDP :49000-49007     │      HTTP :8086                  │
│                              ▼                                   │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │ api-server.js (4,617 lines)                              │  │
│  │ • Raw Node.js HTTP server                                │  │
│  │ • Manual routing (if-else chains)                        │  │
│  │ • No validation                                          │  │
│  │ • No authentication                                      │  │
│  │ • Hardcoded single user ("default")                      │  │
│  └───────────────────────────────────────────────────────────┘  │
│                              │                                   │
│                         HTTP :5001                               │
│                              ▼                                   │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │ Svelte SPA (Vite dev server :3000)                       │  │
│  │ • Static build served separately                         │  │
│  │ • Polls API for updates                                  │  │
│  └───────────────────────────────────────────────────────────┘  │
│                                                                  │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │ FILE SYSTEM                                               │  │
│  │ • data/flight_logs.json (sessions)                       │  │
│  │ • data/user_progress.json (legacy)                       │  │
│  │ • scenarios/*.json (definitions)                         │  │
│  └───────────────────────────────────────────────────────────┘  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Current Technology Stack

| Component | Technology | Lines/Size |
|-----------|------------|------------|
| API Server | Raw Node.js http module | 4,617 lines |
| Frontend | Svelte 4 + Vite | 30+ components |
| Storage | JSON files (flight_logs.json) | ~17KB base |
| Authentication | None | N/A |
| Database | None (flat files) | N/A |
| Documentation | None | N/A |
| Testing | Jest (modules only) | Partial coverage |
| Routing | Manual if-else chains | ~800+ lines |

### Problems with Current Architecture

| Problem | Impact | Severity |
|---------|--------|----------|
| **4,617-line api-server.js** | Hard to maintain, single point of failure | High |
| **Manual routing** | Error-prone, no patterns, hard to extend | High |
| **No TypeScript** | No compile-time errors, poor IDE support | Medium |
| **No API validation** | Invalid data can crash the system | High |
| **No authentication** | No user accounts, no progress tracking | High |
| **Single user model** | Cannot support multiple pilots | Medium |
| **JSON file storage** | No query capability, race conditions possible | Medium |
| **No API documentation** | Hard to onboard developers | Medium |
| **No tests for api-server** | Bugs found in production | High |
| **100% offline** | No cloud sync, no catalog, no marketplace | Low (now) |

---

## Future State (Migration Plan)

### System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│ FUTURE ARCHITECTURE (to-be)                                     │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │ X-PLANE + FlyWithLua (unchanged)                          │  │
│  └───────────────────────────────────────────────────────────┘  │
│                              │                                   │
│         UDP :49000-49007     │      HTTP :8086                  │
│                              ▼                                   │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │ NODE.JS + Fastify + TypeScript (:3001)                    │  │
│  │                                                            │  │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐   │  │
│  │  │  REST API   │  │   Prisma    │  │  WebSocket      │   │  │
│  │  │  (routes)   │  │   (SQLite)  │  │  (:3001)        │   │  │
│  │  └─────────────┘  │  stratum.db │  └─────────────────┘   │  │
│  │  ┌─────────────┐  └─────────────┘  ┌─────────────────┐   │  │
│  │  │  Swagger    │  ┌─────────────┐  │  Auth Layer     │   │  │
│  │  │  UI (:3001) │  │   Modules   │  │  (Basic→Auth0)  │   │  │
│  │  └─────────────┘  └─────────────┘  └─────────────────┘   │  │
│  └───────────────────────────────────────────────────────────┘  │
│                              │                                   │
│                      HTTP :3001 / WS                             │
│                              │                                   │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │ Svelte SPA (compiled, served by Fastify)                  │  │
│  │ • Login with Microsoft (Entra) or email                   │  │
│  │ • Progress tracking per user                              │  │
│  │ • Session review with telemetry replay                    │  │
│  └───────────────────────────────────────────────────────────┘  │
│                                                                  │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │ DATABASE (SQLite local / PostgreSQL cloud)                │  │
│  │ • Users, Sessions, Maneuvers, Telemetry                   │  │
│  │ • Prisma ORM for type-safe queries                        │  │
│  └───────────────────────────────────────────────────────────┘  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│ CLOUD SERVICES (Phase 2+)                                       │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │ FLY.IO (api.stratum.training)                             │  │
│  │ • Fastify/Express API                                     │  │
│  │ • Fly PostgreSQL (Stratum)                                │  │
│  │ • Scenario catalog                                        │  │
│  │ • Launch token generation                                 │  │
│  └───────────────────────────────────────────────────────────┘  │
│                              │                                   │
│                         HTTPS                                    │
│                              │                                   │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │ AUTH0 (Authentication Broker)                             │  │
│  │ • Self-signup (email/password)                            │  │
│  │ • Microsoft Entra SSO (aircraft manufacturer)             │  │
│  └───────────────────────────────────────────────────────────┘  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Future Technology Stack

| Component | Technology | Benefits |
|-----------|------------|----------|
| API Server | Fastify + TypeScript | Modular, type-safe, validated |
| ORM | Prisma | Type-safe database access, dual-db support |
| Database (local) | SQLite | Single file, no server, <30s startup |
| Database (cloud) | PostgreSQL (Fly.io) | Managed, scalable, queryable |
| Authentication | Abstract layer | Demo basic → Auth0 + Entra SSO |
| Documentation | Swagger/OpenAPI | Auto-generated, interactive |
| Testing | Jest | 80%+ coverage target |
| Frontend | Svelte (unchanged) | Compiled, served by Fastify |

---

## Comparison: Current vs. Future

### Architecture Comparison

| Aspect | Current | Future | Improvement |
|--------|---------|--------|-------------|
| **API Server** | 4,617-line monolithic | Modular Fastify routes | Maintainable, testable |
| **Language** | JavaScript | TypeScript | Type safety, IDE support |
| **Routing** | Manual if-else | Fastify decorators | Pattern-based, declarative |
| **Validation** | None | JSON Schema (TypeBox) | Runtime validation |
| **Database** | JSON files | Prisma + SQLite/PostgreSQL | Queryable, relational |
| **Authentication** | None | Abstract auth layer | User accounts, Entra SSO |
| **Users** | Single (hardcoded) | Multi-user with auth | Progress tracking per user |
| **Documentation** | None | Swagger UI | Self-documenting API |
| **Testing** | Partial (modules) | Full (routes + services) | 80%+ coverage |
| **Deployment** | Manual npm start | Installer + auto-update | User-friendly |

### Code Organization Comparison

**Current:**
```
api-server.js          # 4,617 lines (everything)
├── HTTP routing       # ~800 lines of if-else
├── API handlers       # Mixed with routing
├── Data access        # Direct file I/O
└── Auth (none)        # N/A
```

**Future:**
```
src/
├── server.ts          # Entry point (~20 lines)
├── app.ts             # Fastify instance (~50 lines)
├── plugins/           # Extensions (~100 lines total)
│   ├── cors.ts
│   ├── swagger.ts
│   └── auth.ts        # JWT validation
├── routes/            # Modular endpoints (~50 lines each)
│   ├── auth.ts
│   ├── scenarios.ts
│   └── sessions.ts
├── auth/              # Authentication layer (~300 lines)
│   ├── types.ts
│   ├── basic-provider.ts
│   └── auth0-provider.ts
└── services/          # Business logic
prisma/
└── schema.prisma      # Database schema (~200 lines)
```

### Database Comparison

| Aspect | Current (JSON) | Future (SQLite) |
|--------|----------------|-----------------|
| **Storage** | `flight_logs.json` | `data/stratum.db` |
| **Format** | Flat file | Relational |
| **Querying** | Load all, filter in memory | SQL queries |
| **Transactions** | None | ACID compliant |
| **Schema** | None (implicit) | Explicit (Prisma) |
| **Size (100 flights)** | ~2MB JSON | ~100MB SQLite |
| **Backup** | Copy file | Copy file |

---

## Key Improvements Explained

### 1. Fastify + TypeScript

**Problem:** `api-server.js` is 4,617 lines of manual routing with no type safety.

**Solution:** Fastify's decorator-based routing with TypeScript.

```typescript
// Before (current)
if (url === '/api/dashboard' && method === 'GET') {
  handleGetDashboard(req, res);
}

// After (future)
app.get('/api/dashboard', {
  schema: {
    response: DashboardSchema
  }
}, async (request, reply) => {
  return dashboardService.getStats();
});
```

**Benefits:**
- Type-safe request/response
- Automatic validation
- Plugin ecosystem
- Better error handling

### 2. Prisma ORM

**Problem:** Manual JSON file parsing, no query capability.

**Solution:** Type-safe database access with Prisma.

```typescript
// Before (current)
const sessions = JSON.parse(fs.readFileSync('data/flight_logs.json'))
  .sessions
  .filter(s => s.aircraft === 'SR22');

// After (future)
const sessions = await prisma.session.findMany({
  where: { aircraft: 'SR22' },
  include: { maneuvers: true }
});
```

**Benefits:**
- Type-safe queries
- Migration management
- Dual-database support (SQLite/PostgreSQL)
- IDE autocomplete

### 3. Abstract Authentication Layer

**Problem:** No user accounts, no authentication.

**Solution:** Provider pattern allowing demo basic auth → production Auth0.

```typescript
interface AuthProvider {
  login(email: string, password: string): Promise<AuthResult>;
  register(email: string, password: string, displayName: string): Promise<AuthResult>;
  refresh(refreshToken: string): Promise<AuthResult>;
}

// Factory switches providers
function getAuthProvider(): AuthProvider {
  return process.env.AUTH_PROVIDER === 'auth0' 
    ? new Auth0Provider()      // Production
    : new BasicAuthProvider(); // Demo
}
```

**Benefits:**
- Demo works immediately
- Production ready for Entra SSO
- No rewrite when switching

### 4. Multi-Database Support

**Problem:** Current JSON files don't scale to cloud.

**Solution:** Prisma with dual-database support.

```env
# Local development
DATABASE_PROVIDER=sqlite
DATABASE_URL="file:./data/stratum.db"

# Production (Fly.io)
DATABASE_PROVIDER=postgresql
DATABASE_URL="postgresql://user:pass@host:5432/stratum"
```

**Benefits:**
- Same code for local and cloud
- SQLite for simplicity (local)
- PostgreSQL for scale (cloud)
- No code changes between environments

### 5. WebSocket for Real-Time

**Problem:** Dashboard polls every 100ms (10 requests/second).

**Solution:** WebSocket push for telemetry.

```typescript
// Before (current)
// GET /api/status polled every 100ms

// After (future)
ws.send(JSON.stringify({
  topic: 'telemetry/session-123',
  data: { altitude: 5000, speed: 120 }
}));
```

**Benefits:**
- Reduces server load
- Instant updates
- Enables real-time features

### 6. Swagger Documentation

**Problem:** No API documentation, hard to onboard developers.

**Solution:** Auto-generated Swagger UI.

```typescript
app.get('/api/scenarios', {
  schema: {
    description: 'List all training scenarios',
    tags: ['Scenarios'],
    querystring: {
      type: 'object',
      properties: { includeChallenges: { type: 'boolean' } }
    }
  }
}, async (request, reply) => { /* ... */ });
```

**Benefits:**
- Self-documenting API
- Interactive testing at `/docs`
- OpenAPI schema export

---

## Cloud Architecture (Phase 2+)

### The Core Constraint

X-Plane is always **local** - it cannot run in the cloud. Even with cloud-hosted APIs and databases, a local component is required:

```
┌─────────────────────┐         HTTPS/WebSocket          ┌─────────────────────┐
│ X-Plane (local)     │ ────► Local Agent/API ───────►  │ Cloud (API + DB)    │
│ • :8086 telemetry   │                                  │ • Fly.io            │
│ • :49000-49007 UDP  │                                  │ • PostgreSQL        │
└─────────────────────┘                                  └─────────────────────┘
                              ▲
                              │
                    This must exist locally
```

### Architecture Options

#### Option A: Local Agent + Cloud API (Recommended)

```
┌─────────────────────┐     WebSocket      ┌─────────────────────────┐
│ X-Plane             │ ─────────────────► │ Cloud API               │
│                     │                    │ • Fastify               │
└─────────────────────┘                    │ • PostgreSQL            │
       │                                   └─────────────────────────┘
       │ HTTP :8086                              ▲
       ▼                                         │ HTTPS
┌─────────────────────┐                          │
│ Local Agent         │                          │
│ • Polls X-Plane     │                          │
│ • Sends to cloud    │                          │
│ • Fallback: local DB│ ──────► Dashboard ──────┘
└─────────────────────┘     (cloud or local)
```

**Local Agent responsibilities:**
- Poll X-Plane :8086 every 100ms
- Send telemetry to cloud via WebSocket/HTTPS
- Cache locally if offline
- Auto-reconnect on connection loss

#### Option B: Browser Bridge (Less Reliable)

```
┌─────────────────────┐     HTTPS     ┌─────────────────────┐
│ X-Plane             │ ◄──────────── │ Browser             │
└─────────────────────┘               │ • Dashboard         │
       │                              └─────────────────────┘
       │ HTTP :8086                           ▲
       ▼                                      │
┌─────────────────────┐                       │
│ Browser             │ ◄─────────────────────┘
│ • Dashboard         │      HTTPS
│ • Polls X-Plane     │
│ • Forwards to cloud │
└─────────────────────┘
```

**Problem:** Browser must stay open, limited offline support.

### WebSocket vs HTTPS for Cloud

| Factor | WebSocket | HTTPS (polling) | SSE |
|--------|-----------|-----------------|-----|
| **Latency** | Real-time | Request-response | Real-time |
| **Firewall** | Good | Best | Good |
| **Offline handling** | Auto-reconnect needed | Built-in retry | Built-in |
| **AI code gen** | Good | Best | Good |
| **Complexity** | Medium | Low | Low |
| **Bidirectional** | Yes | No | No |

**Protocol selection by direction:**

| Direction | Protocol | Why |
|-----------|----------|-----|
| Agent → Cloud | WebSocket | Real-time, low latency |
| Cloud → Dashboard | WebSocket | Real-time updates |
| Dashboard → Cloud | HTTPS | REST API calls |

### Recommended Cloud Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│ LOCAL MACHINE                                                   │
│                                                                 │
│  ┌───────────────┐    WebSocket    ┌─────────────────────────┐ │
│  │ X-Plane       │ ─────────────► │ Local Agent             │ │
│  │ • :8086       │                │ • Polls X-Plane         │ │
│  │ • :49000-49007│                │ • Sends to cloud        │ │
│  └───────────────┘                │ • Caches if offline     │ │
│                                    │ • Reconnects on loss    │ │
│                                    └───────────┬─────────────┘ │
│                                                │           │
│                                      HTTPS/WebSocket       │
│                                                │           │
└────────────────────────────────────────────────┼───────────┘
                                                 │
                                                 ▼
┌─────────────────────────────────────────────────────────────────┐
│ CLOUD (Fly.io)                                                │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ Fastify API (:8080)                                     │   │
│  │ • POST /telemetry (agent sends data)                    │   │
│  │ • WebSocket /ws (real-time updates)                     │   │
│  │ • REST endpoints (dashboard queries)                    │   │
│  └─────────────────────────────────────────────────────────┘   │
│                              │                                  │
│                         PostgreSQL                              │
│                              │                                  │
│                         Fly Volume                              │
│                         (scenarios)                             │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### When to Use What

| Scenario | Local API | Cloud API | Protocol |
|----------|-----------|-----------|----------|
| **Phase 1 (now)** | ✅ SQLite | ❌ | WebSocket |
| **Phase 2 (catalog)** | ✅ Import from cloud | ✅ Fly.io | HTTPS |
| **Phase 3+ (cloud sync)** | ❌ (optional) | ✅ PostgreSQL | WebSocket + HTTPS |
| **Full cloud (future)** | Optional (fallback) | ✅ Primary | WebSocket |

### What Changes for Cloud

```typescript
// Local agent (new file - Phase 3+)
class TelemetryAgent {
  private ws: WebSocket;
  private xplaneApi: XPlaneWebApi;
  
  async start() {
    this.ws = new WebSocket(process.env.CLOUD_WS_URL);
    this.xplaneApi = new XPlaneWebApi();
    
    // Poll X-Plane and send to cloud
    setInterval(async () => {
      const telemetry = await this.xplaneApi.getTelemetry();
      this.ws.send(JSON.stringify({ type: 'telemetry', data: telemetry }));
    }, 100);
    
    // Handle reconnection
    this.ws.on('close', () => this.reconnect());
  }
  
  private reconnect() {
    setTimeout(() => this.start(), 5000);
  }
}
```

### WebSocket is Correct for Cloud

WebSocket remains the right choice for cloud architecture because:

1. **Real-time telemetry** - Low latency required for flight data
2. **Bidirectional** - Agent sends telemetry, receives commands
3. **Auto-reconnect** - Handles intermittent connections gracefully
4. **AI code generation** - Well-documented, easy to implement

---

## Migration Timeline

| Phase | Duration | Deliverables |
|-------|----------|--------------|
| 1. Foundation | 1 week | TypeScript, Fastify, SQLite, project structure |
| 1B. Auth | 1 week | Abstract auth layer, BasicAuthProvider, Svelte login |
| 2. Cloud Catalog | 0.5 week | Fly.io deployment, catalog API |
| 2B. Deep Link | 0.5 week | Protocol handler, import flow |
| 3. Documentation | 0.5 week | Swagger UI, complete API docs |
| 4. Testing | 1 week | Integration tests, 80%+ coverage |
| 5. Migration | 0.5 week | Legacy data migration script |
| 6. Installer | 1 week | Desktop installer (NSIS/DMG) |

**Total: ~5.5-6 weeks**

**Note:** With AI-assisted code generation, implementation is expected to complete in a few days rather than weeks.

---

## Risk Assessment

| Risk | Mitigation |
|------|------------|
| TypeScript learning curve | Start with simple types, expand incrementally |
| Prisma + SQLite performance | Benchmark before/after, optimize queries |
| Auth layer complexity | Use provider pattern, test each provider |
| Data migration | Write migration script with rollback, test thoroughly |
| Breaking changes | Maintain API compatibility where possible |

---

## Backward Compatibility

### API Compatibility Goals

| Current Endpoint | Future Endpoint | Status |
|-----------------|-----------------|--------|
| `GET /api/dashboard` | `GET /api/dashboard` | Compatible |
| `GET /api/scenarios` | `GET /api/scenarios` | Compatible |
| `POST /api/scenarios/:id/launch` | `POST /api/scenarios/:id/launch` | Compatible |
| `GET /api/sessions` | `GET /api/sessions` | Compatible |

### Data Migration

Existing `flight_logs.json` data will be migrated to SQLite via a one-time script that preserves all session data, maneuvers, and user progress.

---

## Technology Selection Decision

### The Question

During planning, a team member suggested using **Phoenix (Elixir)** for the backend instead of **Fastify (TypeScript)**. This section documents the analysis and decision.

### Comparison

| Factor | Phoenix/Elixir | Fastify/TypeScript | Winner |
|--------|----------------|-------------------|--------|
| **Project Type** | Desktop app + local API | Desktop app + local API | Tie |
| **Timeline** | Weeks to learn Elixir | Immediate (team knows JS) | **Fastify** |
| **AI Code Gen** | Less training data | More training data | **Fastify** |
| **X-Plane Integ.** | Requires bridging | Native JavaScript | **Fastify** |
| **Real-time** | Channels (excellent) | WebSocket (very good) | Tie |
| **Talent Pool** | Small (niche) | Large (mainstream) | **Fastify** |
| **Learning Curve** | Steep (new paradigm) | Low (known stack) | **Fastify** |

### Why Not Elixir (For This Project)

**Elixir/Phoenix strengths:**
- Millions of concurrent connections (99.999% uptime systems)
- Real-time apps at massive scale (Slack, Discord)
- Telecom systems (origin of BEAM)

**This project doesn't need:**
- Millions of concurrent connections (single user = one WebSocket)
- Telecom-grade reliability (desktop app, not distributed system)
- The BEAM paradigm (processes, genservers)

**Elixir would make sense if we build:**
- Multi-pilot training center (cloud, many concurrent users)
- SaaS platform with 99.9% SLA
- High-traffic vendor marketplace

### Why Fastify/TypeScript Wins

1. **Immediate productivity** - Team writes JavaScript/TypeScript today
2. **AI-assisted code generation** - Far more training data available
3. **X-Plane integration** - Native JavaScript, no bridging layer
4. **Hiring/maintenance** - Larger talent pool, lower cost
5. **Migration plan already exists** - Detailed in `docs/MIGRATION-PLAN.md`

### Cost of Switching to Elixir

| Cost | Impact |
|------|--------|
| Learning Elixir syntax | 1-2 weeks |
| Learning Phoenix patterns | 2-3 weeks |
| Learning BEAM concepts | 3-4 weeks |
| AI code generation effectiveness | Reduced |
| Total delay before shipping | **4-8 weeks** |

### Decision

**Stick with Fastify + TypeScript** for Phase 1-3:

- ✅ Fits the project scope (desktop app, not distributed system)
- ✅ Team can work immediately
- ✅ AI-assisted code generation works well
- ✅ Easier to hire/maintain developers
- ✅ Good enough performance (not serving millions of users)

**Reserve Elixir as a future option** if the project evolves into a cloud-based multi-user training platform requiring massive scale.

---

## Conclusion

The migration transforms Stratum from a prototype to a production-ready system:

| Category | Before | After |
|----------|--------|-------|
| **Maintainability** | Single 4,617-line file | Modular, testable architecture |
| **Type Safety** | None | Full TypeScript |
| **Authentication** | None | User accounts + Entra SSO |
| **Database** | JSON files | SQLite (local) / PostgreSQL (cloud) |
| **Documentation** | None | Auto-generated Swagger |
| **Testing** | Partial | 80%+ coverage target |
| **Deployment** | Manual | Desktop installer |
| **Scalability** | Single user, local only | Multi-user, cloud-ready |

The investment in this migration enables future capabilities:
- Cloud sync across devices
- Vendor scenario marketplace
- Aircraft manufacturer integration (Entra SSO)
- Course definitions and progression
- Social features (follow pilots, share flights)

---

## Related Documentation

- `docs/MIGRATION-PLAN.md` - Detailed implementation plan
- `docs/SYSTEM-ARCHITECTURE.md` - Current system architecture
- `AGENTS.md` - Development guidelines
- `CLAUDE.md` - Full development context
