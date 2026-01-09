# Training Platform Implementation Plan

**Created**: January 8, 2026  
**Timeline**: 8 calendar days  
**Goal**: Complete replacement for `training-scenario-testing` project

---

## Architecture Decisions

### 1. X-Plane Integration: Modular with Redis Pub/Sub

**Decision**: Option C - Modular architecture with communication layer

```
┌─────────────────────────────────────────────────────────────────┐
│                        DEPLOYMENT MODELS                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  MODEL 1: 100% Local (Development)                              │
│  ┌──────────────┐                                               │
│  │ X-Plane      │ UDP (port 49000)                              │
│  └──────┬───────┘                                               │
│         │                                                       │
│         ▼                                                       │
│  ┌─────────────────┐  Redis/   ┌─────────────┐                  │
│  │ X-Plane Service │◄─────────►│ API Service │                  │
│  │ (UDP + Lua)     │  IPC      │ (Fastify)   │                  │
│  └─────────────────┘           └─────────────┘                  │
│                                                                 │
│  MODEL 2: Hybrid (X-Plane local, API cloud - Future)            │
│  ┌──────────────┐                    ┌─────────────────┐       │
│  │ X-Plane      │─────HTTPS/WebSocket┤► Cloud API       │       │
│  └──────┬───────┘                    └─────────────────┘       │
│         │                                                         │
│         ▼                                                         │
│  ┌─────────────────┐                                             │
│  │ Local Service   │                                             │
│  └─────────────────┘                                             │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

**Why**: Flexibility to run locally or split between devices/cloud.

---

### 2. Lua Scripts: Hybrid Approach

**Decision**: Option C - Keep existing, create new

| Script | Purpose | Status |
|--------|---------|--------|
| `compatible-hud.lua` | Original HUD, backward compatible | Keep unchanged |
| `stratum-hud.lua` | New enhanced HUD | Create new |

**Why**: No breaking changes for existing users, gradual migration path.

---

### 3. Dashboard: Rebuild with SvelteKit

**Decision**: Rebuild as part of this project

**Stack**:
- Framework: SvelteKit
- UI Library: Skeleton UI or shadcn-svelte
- Build: Vite
- State: Svelte stores
- Data: TanStack Query + fetch

**Timeline**: Post-8-day sprint (this sprint focuses on backend)

---

### 4. Voice Recognition: Hybrid Approach

**Decision**: Keep Google Cloud, add Web Speech API fallback

| Provider | Use When | Setup Required |
|----------|----------|----------------|
| Google Cloud Speech | Production, high accuracy | GCP credentials |
| Web Speech API | Fallback, offline | Browser-native |

---

### 5. Redis: Docker with Mock Fallback

**Decision**: Docker primary, in-memory mock for development

**Installation**:
```bash
# Development (no Docker)
npm run dev  # Uses in-memory store if Redis unavailable

# Production
./install-redis.sh  # Detects OS, installs Redis via Docker/apt/brew
```

**Port**: 6379 (standard)

---

## Port Configuration

| Service | Port | Protocol |
|---------|------|----------|
| Fastify API | 3001 | HTTP |
| WebSocket | 3001 | WS (same server) |
| Svelte Dashboard | 3000 | HTTP (future) |
| X-Plane UDP | 49000 | UDP |
| Redis | 6379 | TCP |

---

## Database Choice

**Decision**: PostgreSQL for both development and production

**Rationale**:
- SQLite: Zero config, portable, works great for single-user
- PostgreSQL: Better for production/fly.io deployment
- Prisma: Easy migration path between providers

**Environment**:
```env
DATABASE_PROVIDER=postgresql
DATABASE_URL="file:./dev.db"
```

---

## 8-Day Implementation Schedule

### Day 1: Foundation & Configuration
- [ ] Project infrastructure setup
- [ ] Telemetry data types (34+ datarefs)
- [ ] Redis connection with mock fallback
- [ ] WebSocket infrastructure
- [ ] Updated Prisma schema

### Day 2: X-Plane UDP Server
- [ ] UDP server on port 49000
- [ ] Parse RREF and PREL messages
- [ ] Handle 34+ datarefs
- [ ] Redis pub/sub for data distribution

### Day 3: Scenario Engine & Execution
- [ ] Load scenarios from database
- [ ] Validate scenario structure
- [ ] Execute scenario sessions
- [ ] Manage scenario state machine

### Day 4: Lua HUD Bridge & New HUD
- [ ] Create `stratum-hud.lua`
- [ ] WebSocket communication
- [ ] Pattern leg awareness
- [ ] Altitude callouts
- [ ] Crash detection

### Day 5: Telemetry Collection & Storage
- [ ] Subscribe to Redis telemetry channel
- [ ] Store samples at 1Hz
- [ ] Downsample for UI (10Hz)
- [ ] Session summary generation

### Day 6: Scoring Engine & Progress
- [ ] Basic landing scoring
- [ ] Flight phase detection
- [ ] User progress tracking
- [ ] Basic leaderboard

### Day 7: AI Debriefing (Placeholder)
- [ ] Gemini API client structure
- [ ] Prompt templates
- [ ] Placeholder implementation
- [ ] API endpoint ready

### Day 8: Polish, Testing & Documentation
- [ ] Install scripts (Redis, HUD)
- [ ] Comprehensive README
- [ ] Basic unit tests
- [ ] End-to-end verification

---

## What's NOT Included (Post-Sprint)

| Feature | Reason | Priority |
|---------|--------|----------|
| Full Svelte dashboard | Requires significant UI work | High |
| Voice recognition (Web Speech) | Time constraint | Medium |
| Advanced scoring rubrics | Basic landing scoring only | Medium |
| Challenge scenarios | Can use basic scenarios | Low |
| Freefly sessions | Post-sprint feature | Low |
| Full JWT authentication | Simplified for development | Medium |
| Comprehensive test suite | Basic tests only | Medium |

---

## API Endpoints

### Scenarios
```
GET    /api/scenarios              List all scenarios
GET    /api/scenarios/:id          Get single scenario
POST   /api/scenarios/:id/launch   Start scenario
POST   /api/scenarios/:id/complete End scenario
POST   /api/scenarios/:id/abort    Cancel scenario
GET    /api/scenarios/:id/state    Current state
```

### Sessions
```
GET  /api/sessions                 List user sessions
GET  /api/sessions/:id             Get session
GET  /api/sessions/:id/telemetry   Full telemetry stream
GET  /api/sessions/:id/telemetry/summary  Aggregated summary
GET  /api/sessions/:id/telemetry/range    Time range query
POST /api/sessions/:id/debriefing  Generate debriefing
```

### Users & Progress
```
GET  /api/users/me                 Get current user
PATCH /api/users/me                Update profile
GET  /api/users/:id/progress       All scenario progress
GET  /api/users/:id/statistics     Aggregated stats
GET  /api/leaderboard              Rankings
```

### Aircraft
```
GET  /api/aircraft                 List aircraft profiles
GET  /api/aircraft/:type           Get aircraft profile
```

### Health
```
GET  /health                       Basic health check
GET  /ready                        Readiness check
GET  /live                         Liveness check
GET  /version                      Version info
```

---

## X-Plane Datarefs Supported

### Position
| Dataref | Property |
|---------|----------|
| `sim/flightmodel/position/latitude` | lat |
| `sim/flightmodel/position/longitude` | lon |
| `sim/flightmodel/position/elevation` | alt |
| `sim/flightmodel/position/phi` | roll |
| `sim/flightmodel/position/theta` | pitch |
| `sim/flightmodel/position/psi` | heading |

### Speeds
| Dataref | Property |
|---------|----------|
| `sim/flightmodel/position/groundspeed` | groundspeed |
| `sim/flightmodel/position/true_airspeed` | tas |
| `sim/cockpit2/gauges/indicators/airspeed_kts_pilot` | ias |
| `sim/flightmodel/position/vh_ind` | vvi |

### Controls
| Dataref | Property |
|---------|----------|
| `sim/cockpit2/controls/throttle_ratio_all` | throttle |
| `sim/cockpit2/controls/flap_handle_deploy_ratio` | flaps |
| `sim/cockpit2/controls/elevator_trim_pct` | elevatorTrim |
| `sim/cockpit2/controls/rudder_pedal` | rudder |
| `sim/cockpit2/engine/ENGN_propmode` | prop |
| `sim/cockpit2/engine/ENGN_mixture` | mixture |
| `sim/cockpit2/engine/indicators/prop_speed_hg_is1` | rpm |
| `sim/cockpit2/indicators/fuel_flow_is1_gph` | fuelFlow |

### Landing Gear
| Dataref | Property |
|---------|----------|
| `sim/cockpit2/systems/landing_gear_ratio` | gear |

### Environment
| Dataref | Property |
|---------|----------|
| `sim/weather/wind_speed_kt[0]` | windSpeed |
| `sim/weather/wind_direction_degt[0]` | windDirection |
| `sim/weather/temperature_ambient_c` | temperature |

---

## File Structure

```
training-platform/
├── prisma/
│   └── schema.prisma              # Full database schema
├── lua/
│   ├── stratum-hud.lua            # New enhanced HUD
│   ├── install-hud.sh             # HUD installation script
│   └── core/                      # Shared Lua modules
├── src/
│   ├── config/
│   │   ├── index.ts               # Environment config
│   │   └── redis.ts               # Redis with mock fallback
│   ├── types/
│   │   ├── telemetry.ts           # X-Plane data types
│   │   ├── session.ts             # Session types
│   │   └── xplane.ts              # X-Plane protocol types
│   ├── services/
│   │   ├── xplane/                # UDP server & parsing
│   │   │   ├── server.ts
│   │   │   ├── parser.ts
│   │   │   ├── datarefs.ts
│   │   │   └── types.ts
│   │   ├── scenario/              # Scenario engine
│   │   │   ├── loader.ts
│   │   │   ├── validator.ts
│   │   │   ├── executor.ts
│   │   │   └── state.ts
│   │   ├── telemetry/             # Collection & storage
│   │   │   ├── collector.ts
│   │   │   ├── analyzer.ts
│   │   │   └── reducer.ts
│   │   ├── scoring/               # Scoring engine
│   │   │   ├── engine.ts
│   │   │   ├── rubrics/
│   │   │   │   ├── landing.ts
│   │   │   │   └── common.ts
│   │   │   ├── analyzer.ts
│   │   │   └── thresholds.ts
│   │   ├── redis.ts               # Pub/sub layer
│   │   └── ai/                    # Gemini integration
│   │       ├── gemini.ts
│   │       ├── debriefing.ts
│   │       └── prompt.ts
│   ├── plugins/
│   │   ├── websocket.ts           # WebSocket (extended)
│   │   └── auth.ts                # Simplified auth
│   ├── routes/
│   │   ├── scenarios.ts           # Scenario endpoints
│   │   ├── sessions.ts            # Session endpoints
│   │   ├── telemetry.ts           # Telemetry endpoints
│   │   ├── progress.ts            # Progress endpoints
│   │   └── debriefing.ts          # AI debriefing
│   ├── app.ts                     # Fastify app
│   └── server.ts                  # Server entry point
├── scripts/
│   ├── install-redis.sh           # Redis installation
│   ├── start-all.sh               # Start services
│   └── stop-all.sh                # Stop services
├── docs/
│   ├── SETUP.md                   # Setup instructions
│   ├── API.md                     # API documentation
│   └── HUD.md                     # HUD guide
├── tests/
│   ├── unit/
│   └── integration/
├── package.json
└── README.md
```

---

## Dependencies to Add

```json
{
  "dependencies": {
    "ioredis": "^5.4.1",           // Redis client
    "ws": "^8.16.0",               // WebSocket (already have)
    "uuid": "^9.0.1",              // Session IDs
    "@google/generative-ai": "^0.24.1"  // Future AI
  },
  "devDependencies": {
    "@types/ws": "^8.5.10",        // WebSocket types
    "@types/uuid": "^9.0.8"        // UUID types
  }
}
```

---

## Setup Steps (Post-Implementation)

### Quick Start (Development)
```bash
# Clone and install
git clone <repo>
cd training-platform
npm install

# Setup database
npx prisma db push

# Start server (uses in-memory Redis if not running)
npm run dev
```

### Production Setup
```bash
# Install Redis
./scripts/install-redis.sh

# Setup database
npx prisma db push

# Start all services
./scripts/start-all.sh
```

### X-Plane Setup
```bash
# Install HUD
./scripts/install-hud.sh

# Restart X-Plane
# Ensure FlyWithLua is enabled
```

---

## Testing Checklist

- [ ] X-Plane UDP connection established
- [ ] Telemetry data streaming correctly
- [ ] Scenario launches and executes
- [ ] HUD displays in X-Plane
- [ ] Telemetry stored in database
- [ ] Session scoring completes
- [ ] Progress updates correctly
- [ ] All API endpoints respond

---

## Future Enhancements (Post-Sprint)

1. **Full Svelte Dashboard**
   - Scenario selection UI
   - Real-time telemetry display
   - Progress visualization
   - Debriefing viewer

2. **Voice Recognition**
   - Web Speech API fallback
   - Phraseology analyzer
   - ATC communication training

3. **Advanced Scoring**
   - Full ACS rubrics
   - Maneuver-specific scoring
   - Custom rubric builder

4. **Challenge Scenarios**
   - Progressive difficulty
   - Achievement system
   - Time trials

5. **Freefly Sessions**
   - Non-scenario practice
   - Skill tracking
   - Trend analysis

6. **Multi-User Features**
   - Full JWT auth with Auth0
   - Team management
   - Shared scenarios

---

## Contacts & Resources

- **Repository**: `/home/chasd/src/training-platform`
- **Original Project**: `/home/chasd/src/training-scenario-testing`
- **Prisma Schema**: `prisma/schema.prisma`
- **Swagger Docs**: `/docs` (when running)

---

**Document maintained**: January 8, 2026
