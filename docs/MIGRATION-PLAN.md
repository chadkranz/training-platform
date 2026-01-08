# Stratum Flight Training System - Migration Plan

## Overview

**Current State:**
- 4,617 line raw Node.js `api-server.js` with manual routing
- Manual JSON file storage (`flight_logs.json`, `user_progress.json`)
- No TypeScript, no validation, no API documentation

**Target State:**
- Fastify-based API with type-safe routes
- TypeScript throughout
- Prisma ORM with dual-database support (SQLite local, PostgreSQL cloud)
- WebSocket support for real-time telemetry and dashboard
- Swagger/OpenAPI documentation
- Jest testing with 80%+ coverage
- Abstract authentication layer (demo basic auth → production Auth0)
- Desktop installer for easy user installation

## Multi-Database Support

### Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        DEVELOPMENT                               │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │ NODE.JS (Fastify + TypeScript)                            │  │
│  │                                                            │  │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐   │  │
│  │  │  REST API   │  │   SQLite    │  │  WebSocket      │   │  │
│  │  │  (:3001)    │  │   (local)   │  │  (:3001)        │   │  │
│  │  └─────────────┘  │  stratum.db │  └─────────────────┘   │  │
│  │                   └─────────────┘                         │  │
│  │  ┌─────────────┐  ┌─────────────┐                        │  │
│  │  │  Swagger    │  │ Telemetry   │                        │  │
│  │  │  UI (:3001) │  │ Subscriber  │                        │  │
│  │  └─────────────┘  └─────────────┘                        │  │
│  └───────────────────────────────────────────────────────────┘  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                          PRODUCTION                              │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │ FLY.IO (api.stratum.training)                             │  │
│  │                                                            │  │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐   │  │
│  │  │  REST API   │  │ PostgreSQL  │  │  WebSocket      │   │  │
│  │  │  (:8080)    │  │  (Fly)      │  │  (:8080)        │   │  │
│  │  └─────────────┘  │  Stratum    │  └─────────────────┘   │  │
│  │                   └─────────────┘                         │  │
│  │  ┌─────────────┐  ┌─────────────┐                        │  │
│  │  │  Swagger    │  │ Telemetry   │                        │  │
│  │  │  UI (:8080) │  │ Subscriber  │                        │  │
│  │  └─────────────┘  └─────────────┘                        │  │
│  └───────────────────────────────────────────────────────────┘  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Database Configuration

```env
# Local Development
DATABASE_PROVIDER=sqlite
DATABASE_URL="file:./data/stratum.db"

# Production (Fly.io)
DATABASE_PROVIDER=postgresql
DATABASE_URL="postgresql://user:pass@host:5432/stratum"
```

### Schema Design (Dual-Database Compatible)

```prisma
// prisma/schema.prisma

generator client {
  provider = "prisma-client-js"
  previewFeatures = ["driverAdapters"]
}

datasource db {
  provider = env("DATABASE_PROVIDER")
  url      = env("DATABASE_URL")
}

// JSON stored as String for SQLite compatibility
// PostgreSQL can use native Json type if needed
model Session {
  id            String    @id @default(cuid())
  sessionType   String    // SCENARIO, FREEFLY, TRAINING
  scenarioId    String?
  userId        String?
  startTime     DateTime
  endTime       DateTime?
  duration      Float?
  aircraft      String?
  airport       String?
  runway        String?
  conditions    String?   // JSON stored as text
  userInfo      String?   // JSON stored as text
  result        String?   // JSON stored as text
  metrics       String?   // JSON stored as text
  hasTelemetry  Boolean   @default(false)
  sampleCount   Int       @default(0)
  user          User?     @relation(fields: [userId], references: [id])
  scenario      Scenario? @relation(fields: [scenarioId], references: [id])
  maneuvers     Maneuver[]
  telemetry     TelemetrySample[]
  createdAt     DateTime  @default(now())
}

// JSON query helper (Prisma extension)
model JsonUtils {
  // Helper functions for JSON queries
  // Works on both SQLite (text parsing) and PostgreSQL (native JSON)
}
```

### Migration Commands

```bash
# SQLite (local development)
npx prisma db push
npm run dev

# PostgreSQL (production)
npx prisma migrate deploy
npm start
```

### JSON Query Support

```typescript
// Search sessions by criteria
async function findSessionsByCriteria(userId: string, criteria: {
  aircraft?: string;
  airport?: string;
  startDate?: Date;
  endDate?: Date;
}) {
  // SQLite: Parse JSON string in application code
  // PostgreSQL: Use native JSON queries
  
  const sessions = await prisma.session.findMany({
    where: {
      userId,
      aircraft: criteria.aircraft,
      airport: criteria.airport,
      startTime: {
        gte: criteria.startDate,
        lte: criteria.endDate
      }
    }
   });
   
   // Filter parsed JSON fields in application code for SQLite
   return sessions.filter(s => {
     if (criteria.someJsonField) {
       const conditions = JSON.parse(s.conditions || '{}');
       return conditions.meetsCriteria;
     }
     return true;
   });
 }
 ```

## Authentication Layer

### Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│ AUTHENTICATION LAYER                                            │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ Svelte SPA (Dashboard)                                  │   │
│  │                                                          │   │
│  │  Login Page                                              │   │
│  │  ├── Email/Password form (self-signup)                  │   │
│  │  ├── "Login with Microsoft" (Entra SSO)                 │   │
│  │  └── Demo User (pre-configured)                         │   │
│  └─────────────────────────────────────────────────────────┘   │
│                              │                                  │
│                              ▼                                  │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ Fastify API (:3001)                                     │   │
│  │                                                          │   │
│  │  ┌─────────────────────────────────────────────────┐    │   │
│  │  │ Auth Interface (src/auth/index.ts)              │    │   │
│  │  │                                                 │    │   │
│  │  │  interface AuthProvider {                       │    │   │
│  │  │    login(): Promise<AuthResult>                 │    │   │
│  │  │    register(): Promise<AuthResult>              │    │   │
│  │  │    refresh(): Promise<AuthResult>               │    │   │
│  │  │    validate(): Promise<User | null>             │    │   │
│  │  │    logout(): Promise<void>                      │    │   │
│  │  │  }                                              │    │   │
│  │  └─────────────────────────────────────────────────┘    │   │
│  │          │                        │                       │   │
│  │          ▼                        ▼                       │   │
│  │  ┌──────────────┐        ┌──────────────┐               │   │
│  │  │ BasicAuth    │        │ Auth0Provider│               │   │
│  │  │ Provider     │        │ (placeholder)│               │   │
│  │  │ (Demo)       │        │              │               │   │
│  │  │ • bcrypt     │        │ • Auth0 SDK  │               │   │
│  │  │ • JWT        │        │ • Entra SSO  │               │   │
│  │  │ • SQLite     │        │ • Cloud      │               │   │
│  │  └──────────────┘        └──────────────┘               │   │
│  └─────────────────────────────────────────────────────────┘   │
│                              │                                  │
│                              ▼                                  │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ Database (SQLite local / PostgreSQL cloud)              │   │
│  │  • users table                                          │   │
│  │  • sessions table (refresh tokens)                      │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Provider Interface

```typescript
// src/auth/types.ts
export interface User {
  id: string;
  email: string;
  displayName: string;
  provider: 'basic' | 'entra';
  createdAt: Date;
  lastLogin: Date;
}

export interface AuthResult {
  user: User;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;  // seconds (15min = 900)
}

export interface AuthProvider {
  login(email: string, password: string): Promise<AuthResult>;
  register(email: string, password: string, displayName: string): Promise<AuthResult>;
  refresh(refreshToken: string): Promise<AuthResult>;
  validateToken(accessToken: string): Promise<User | null>;
  logout(refreshToken: string): Promise<void>;
}
```

### Basic Auth Provider (Demo)

```typescript
// src/auth/basic-provider.ts
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { AuthProvider, AuthResult, User } from './types';

const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET!;
const ACCESS_TOKEN_EXPIRY = '15m';
const REFRESH_TOKEN_EXPIRY = '7d';

export class BasicAuthProvider implements AuthProvider {
  async login(email: string, password: string): Promise<AuthResult> {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || user.provider !== 'basic') {
      throw new Error('Invalid credentials');
    }
    
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) throw new Error('Invalid credentials');
    
    return this.createAuthResult(user);
  }
  
  async register(email: string, password: string, displayName: string): Promise<AuthResult> {
    const hash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        email,
        password_hash: hash,
        display_name: displayName,
        provider: 'basic'
      }
    });
    
    return this.createAuthResult(user);
  }
  
  async refresh(refreshToken: string): Promise<AuthResult> {
    const session = await prisma.session.findUnique({
      where: { token: refreshToken }
    });
    
    if (!session || new Date(session.expires_at) < new Date()) {
      throw new Error('Invalid refresh token');
    }
    
    const user = await prisma.user.findUnique({
      where: { id: session.user_id }
    });
    
    if (!user) throw new Error('User not found');
    
    // Delete old session
    await prisma.session.delete({ where: { id: session.id } });
    
    return this.createAuthResult(user);
  }
  
  async validateToken(accessToken: string): Promise<User | null> {
    try {
      const decoded = jwt.verify(accessToken, JWT_SECRET) as { sub: string };
      const user = await prisma.user.findUnique({ where: { id: decoded.sub } });
      return user ? this.toUser(user) : null;
    } catch {
      return null;
    }
  }
  
  async logout(refreshToken: string): Promise<void> {
    await prisma.session.deleteMany({
      where: { token: refreshToken }
    });
  }
  
  private async createAuthResult(user: any): Promise<AuthResult> {
    const accessToken = jwt.sign({ sub: user.id }, JWT_SECRET, { expiresIn: ACCESS_TOKEN_EXPIRY });
    const refreshToken = jwt.sign({ sub: user.id, type: 'refresh' }, JWT_SECRET, { expiresIn: REFRESH_TOKEN_EXPIRY });
    
    // Store refresh token in sessions table
    await prisma.session.create({
      data: {
        user_id: user.id,
        token: refreshToken,
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      }
    });
    
    // Update last login
    await prisma.user.update({
      where: { id: user.id },
      data: { last_login: new Date() }
    });
    
    return {
      user: this.toUser(user),
      accessToken,
      refreshToken,
      expiresIn: 900  // 15 minutes
    };
  }
  
  private toUser(row: any): User {
    return {
      id: row.id,
      email: row.email,
      displayName: row.display_name,
      provider: row.provider,
      createdAt: row.created_at,
      lastLogin: row.last_login
    };
  }
}
```

### Auth0 Provider (Production Placeholder)

```typescript
// src/auth/auth0-provider.ts
import { AuthProvider, AuthResult, User } from './types';

export class Auth0Provider implements AuthProvider {
  async login(email: string, password: string): Promise<AuthResult> {
    throw new Error('Use Microsoft Entra SSO for production login');
  }
  
  async register(email: string, password: string, displayName: string): Promise<AuthResult> {
    throw new Error('Use Microsoft Entra SSO for production');
  }
  
  async refresh(refreshToken: string): Promise<AuthResult> {
    // Implement Auth0 refresh token exchange
    throw new Error('Auth0 not configured');
  }
  
  async validateToken(accessToken: string): Promise<User | null> {
    // Validate with Auth0 JWKS
    return null;
  }
  
  async logout(refreshToken: string): Promise<void> {
    // Revoke with Auth0
  }
}
```

### Factory

```typescript
// src/auth/index.ts
import { BasicAuthProvider } from './basic-provider';
import { Auth0Provider } from './auth0-provider';
import { AuthProvider } from './types';

export function getAuthProvider(): AuthProvider {
  if (process.env.AUTH_PROVIDER === 'auth0') {
    return new Auth0Provider();
  }
  return new BasicAuthProvider();
}

export * from './types';
export * from './basic-provider';
```

### Fastify Routes

```typescript
// src/routes/auth.ts
import { FastifyInstance } from 'fastify';
import { getAuthProvider } from '../auth';

export async function authRoutes(app: FastifyInstance) {
  const auth = getAuthProvider();
  
  app.post('/api/auth/login', async (request, reply) => {
    const { email, password } = request.body as { email: string; password: string };
    try {
      const result = await auth.login(email, password);
      return {
        success: true,
        user: result.user,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        expiresIn: result.expiresIn
      };
    } catch (error) {
      return reply.status(401).send({ error: 'Invalid credentials' });
    }
  });
  
  app.post('/api/auth/register', async (request, reply) => {
    const { email, password, displayName } = request.body as { email: string; password: string; displayName: string };
    
    // Validate password strength
    if (password.length < 8 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
      return reply.status(400).send({ error: 'Password must be 8+ chars with lowercase, uppercase, and number' });
    }
    
    try {
      const result = await auth.register(email, password, displayName);
      return {
        success: true,
        user: result.user,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        expiresIn: result.expiresIn
      };
    } catch (error) {
      return reply.status(400).send({ error: 'Registration failed' });
    }
  });
  
  app.post('/api/auth/refresh', async (request, reply) => {
    const { refreshToken } = request.body as { refreshToken: string };
    try {
      const result = await auth.refresh(refreshToken);
      return {
        success: true,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        expiresIn: result.expiresIn
      };
    } catch (error) {
      return reply.status(401).send({ error: 'Invalid refresh token' });
    }
  });
  
  app.get('/api/auth/me', {
    onRequest: [app.authenticate]
  }, async (request, reply) => {
    return { user: request.user };
  });
  
  app.post('/api/auth/logout', async (request, reply) => {
    const { refreshToken } = request.body as { refreshToken?: string };
    if (refreshToken) {
      await auth.logout(refreshToken);
    }
    return { success: true };
  });
}
```

### JWT Middleware

```typescript
// src/plugins/auth.ts
import fp from 'fastify-plugin';
import jwt from '@fastify/jwt';

async function authPlugin(fastify: FastifyInstance, options: any) {
  await fastify.register(jwt, {
    secret: process.env.JWT_SECRET!
  });
  
  fastify.decorate('authenticate', async function(request: any, reply: any) {
    try {
      await request.jwtVerify();
    } catch (err) {
      reply.status(401).send({ error: 'Unauthorized' });
    }
  });
}

export default fp(authPlugin, { name: 'auth' });
```

### User Database Schema

```prisma
model User {
  id            String    @id @default(cuid())
  email         String    @unique
  password_hash String?   // NULL for Entra users
  display_name  String
  provider      String    @default("basic")  // 'basic' or 'entra'
  external_id   String?   // Entra object ID
  created_at    DateTime  @default(now())
  last_login    DateTime?
  sessions      Session[]
}

model Session {
  id          String    @id @default(cuid())
  user_id     String
  token       String    @unique  // Refresh token
  expires_at  DateTime
  created_at  DateTime  @default(now())
  user        User      @relation(fields: [userId], references: [id])
}
```

### Demo User Seed

```typescript
// prisma/seed.ts
async function main() {
  const bcrypt = await import('bcrypt');
  const passwordHash = await bcrypt.hash('StratumDemo123', 10);
  
  const demoUser = await prisma.user.upsert({
    where: { email: 'demo@stratum.training' },
    update: {},
    create: {
      email: 'demo@stratum.training',
      password_hash: passwordHash,
      display_name: 'Demo Pilot',
      provider: 'basic'
    }
  });
  
  console.log({ demoUser });
}
```

### Svelte Login Component

```svelte
<!-- dashboard/src/components/Login.svelte -->
<script>
  let email = '';
  let password = '';
  let displayName = '';
  let isRegistering = false;
  let error = '';
  
  async function handleSubmit() {
    const endpoint = isRegistering ? '/api/auth/register' : '/api/auth/login';
    const body = isRegistering 
      ? { email, password, displayName }
      : { email, password };
    
    const res = await fetch(`http://localhost:3001${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    
    if (res.ok) {
      const data = await res.json();
      document.cookie = `accessToken=${data.accessToken}; path=/; HttpOnly; SameSite=Lax`;
      document.cookie = `refreshToken=${data.refreshToken}; path=/; HttpOnly; SameSite=Lax`;
      window.location.href = '/';
    } else {
      const data = await res.json();
      error = data.error;
    }
  }
</script>

<form on:submit|preventDefault={handleSubmit}>
  <input bind:value={email} type="email" placeholder="Email" required />
  <input bind:value={password} type="password" placeholder="Password" required />
  {#if isRegistering}
    <input bind:value={displayName} type="text" placeholder="Display Name" required />
  {/if}
  {#if error}
    <p class="error">{error}</p>
  {/if}
  <button type="submit">{isRegistering ? 'Sign Up' : 'Sign In'}</button>
  <button type="button" on:click={() => isRegistering = !isRegistering}>
    {isRegistering ? 'Have an account? Sign In' : 'Need an account? Sign Up'}
  </button>
</form>

<style>
  .error { color: red; }
</style>
```

### Auth Timeline

| Day | Tasks |
|-----|-------|
| 1 | Prisma schema update (users, sessions tables), BasicAuthProvider |
| 2 | Fastify auth routes, JWT middleware |
| 3 | Svelte login component, cookie handling |
| 4 | Protect existing API routes with auth |
| 5 | Test flow, password validation, demo user |
| 6-7 | Buffer, documentation |

## Decisions Made

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Database | SQLite (local) / PostgreSQL (cloud) | Dual-database with Prisma ORM |
| Database File | stratum.db | Local: single file; Cloud: managed PostgreSQL |
| Telemetry | WebSocket + Database | Real-time updates via WebSocket, persistent storage |
| Services | None (embedded) | No background services required, lower resource usage |
| Docker | Not required | Simplifies installation for end users |
| Config | .env files | Standard practice |
| Documentation | Swagger/OpenAPI | Industry standard, interactive UI |
| Auth | Abstract Layer | Basic demo → Auth0 production |
| Auth Provider | Basic + Auth0 | Basic for demo, Auth0 for Microsoft Entra SSO |
| Password Rules | 8+ chars, lowercase, uppercase, number | Security requirement |
| Token Expiry | Access: 15min, Refresh: 7 days | Security + UX balance |
| Installation | Electron/NSIS/DMG | Desktop installers for easy user setup |
| Cloud Hosting | Fly.io | Node.js native, Fly Postgres available |
| Cloud DB | Fly Postgres | Managed, simple setup |
| Protocol Handler | Auto-register | User-friendly, no manual setup |
| Scenario Uploads | Manual (admin) | Build upload endpoint later |
| JSON Support | Application-level parse | Works on both SQLite and PostgreSQL |

## Phase 1: Foundation (Week 1)

### 1.1 Project Restructuring

```
training-scenario-testing/
├── src/
│   ├── server.ts              # Entry point
│   ├── app.ts                 # Fastify instance & plugins
│   ├── plugins/               # Fastify plugins
│   │   ├── cors.ts
│   │   ├── swagger.ts         # Swagger/OpenAPI
│   │   ├── websocket.ts       # WebSocket support
│   │   └── auth.ts            # JWT validation middleware
│   ├── routes/                # Route definitions
│   │   ├── index.ts           # Route registration
│   │   ├── auth.ts            # Login, register, refresh, logout
│   │   ├── scenarios.ts
│   │   ├── sessions.ts
│   │   ├── users.ts
│   │   ├── aircraft.ts
│   │   ├── thresholds.ts
│   │   ├── challenges.ts
│   │   └── telemetry.ts
│   ├── auth/                  # Authentication layer
│   │   ├── index.ts           # Factory + interface exports
│   │   ├── types.ts           # TypeScript interfaces
│   │   ├── basic-provider.ts  # Demo provider (bcrypt + JWT)
│   │   └── auth0-provider.ts  # Auth0 placeholder (Entra SSO)
│   ├── schemas/               # JSON Schema validation
│   │   ├── index.ts
│   │   ├── components.ts      # Reusable components
│   │   ├── session.ts
│   │   ├── scenario.ts
│   │   └── user.ts
│   ├── services/              # Business logic
│   ├── repositories/          # Prisma data access
│   ├── websocket/             # WebSocket handler
│   │   ├── handler.ts
│   │   └── topics.ts
│   └── types/                 # TypeScript types
├── prisma/
│   ├── schema.prisma          # Database schema (SQLite + PostgreSQL)
│   └── seed.ts                # Seed data (includes demo user)
├── bin/
│   ├── start.sh               # Linux/macOS start script
│   └── stratumn.exe           # Optional Electron wrapper
├── .env.example
├── tsconfig.json
├── jest.config.ts
└── package.json
```

### 1.2 Dependencies

```bash
# Core
npm install fastify @fastify/cors @fastify/sensible @fastify/rate-limit \
  @fastify/websocket @fastify/swagger @fastify/swagger-ui \
  @sinclair/typebox @prisma/client better-sqlite3 ws \
  bcrypt jsonwebtoken

# TypeScript & Testing
npm install -D typescript tsx @types/node jest ts-jest @types/jest \
  @types/ws @types/bcrypt prisma
```

### 1.3 TypeScript Configuration

**`tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "outDir": "./dist",
    "rootDir": "./src",
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "tests"]
}
```

### 1.4 Database Configuration

SQLite is an embedded database that requires no server or Docker. The database is a single file stored in `data/stratum.db`.

**`.env`**

```env
# Database
DATABASE_URL="file:./data/stratum.db"

# Server
PORT=3001
NODE_ENV=development
LOG_LEVEL=debug

# Dashboard
DASHBOARD_URL="http://localhost:3000"

# Session
SESSION_SECRET="your-session-secret-change-in-production"

# Authentication
JWT_SECRET="your-jwt-secret-change-in-production"
AUTH_PROVIDER="basic"  # "basic" for demo, "auth0" for production
```

**Initialize the database:**

```bash
npx prisma db push
```

This creates the SQLite database file and applies the schema. The database is ready to use immediately.

### 1.5 Environment Variables

**`.env.example`**

```env
# Database
DATABASE_URL="file:./data/stratum.db"

# Server
PORT=3001
NODE_ENV=development
LOG_LEVEL=debug

# Dashboard
DASHBOARD_URL="http://localhost:3000"

# Session
SESSION_SECRET="your-session-secret-change-in-production"

# Authentication
JWT_SECRET="your-jwt-secret-change-in-production"
AUTH_PROVIDER="basic"  # "basic" for demo, "auth0" for production
```

## Phase 2: Database Schema (Prisma)

### 2.1 Complete Schema

**`prisma/schema.prisma`**

```prisma
generator client {
  provider = "prisma-client-js"
  previewFeatures = ["driverAdapters"]
}

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

model User {
  id          String    @id @default(cuid())
  email       String    @unique
  firstName   String
  lastName    String
  companyName String?
  role        String    @default("pilot")
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
  sessions    Session[]
  profiles    UserProfile[]
}

model Scenario {
  id            String    @id
  name          String
  category      String
  description   String?
  difficulty    String?
  airport       String?
  runway        String?
  aircraft      String?
  parameters    String?   // SQLite doesn't have native JSON, stored as text
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
  sessions      Session[]
  progress      ScenarioProgress[]
}

model Session {
  id            String    @id @default(cuid())
  sessionType   String    // SCENARIO, FREEFLY, TRAINING
  scenarioId    String?
  userId        String?
  startTime     DateTime
  endTime       DateTime?
  duration      Float?
  aircraft      String?
  airport       String?
  runway        String?
  conditions    String?   // JSON stored as text
  userInfo      String?   // JSON stored as text
  result        String?   // JSON stored as text
  metrics       String?   // JSON stored as text
  hasTelemetry  Boolean   @default(false)
  sampleCount   Int       @default(0)
  user          User?     @relation(fields: [userId], references: [id])
  scenario      Scenario? @relation(fields: [scenarioId], references: [id])
  maneuvers     Maneuver[]
  telemetry     TelemetrySample[]
  createdAt     DateTime  @default(now())
}

model Maneuver {
  id            String    @id @default(cuid())
  sessionId     String
  maneuverId    String
  maneuverName  String
  category      String
  startTime     DateTime
  endTime       DateTime?
  duration      Float?
  quality       String?   // JSON stored as text
  metrics       String?   // JSON stored as text
  session       Session   @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  createdAt     DateTime  @default(now())
}

model TelemetrySample {
  id          String    @id @default(cuid())
  sessionId   String
  timestamp   DateTime
  latitude    Float
  longitude   Float
  altitudeMsl Float
  altitudeAgl Float
  groundspeed Float
  vvi         Float
  trueAirspeed Float?
  indicatedAirspeed Float?
  pitch       Float
  roll        Float
  heading     Float
  throttle    Float
  flaps       Float
  elevatorTrim Float
  rudder      Float?
  rpm         Float
  mixture     Float
  prop        Float
  fuelFlow    Float?
  gearDeflection String? // JSON array stored as text
  windSpeed   Float?
  windDirection Float?
  visibility  Float?
  sampleIndex Int
  session     Session   @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  @@index([sessionId, timestamp])
  @@index([sessionId, sampleIndex])
}

model ScenarioProgress {
  id            String    @id @default(cuid())
  scenarioId    String
  userId        String?
  status        String    @default("NOT_STARTED") // NOT_STARTED, IN_PROGRESS, COMPLETED
  attempts      Int       @default(0)
  bestScore     Float?
  lastScore     Float?
  firstAttemptAt DateTime?
  completedAt   DateTime?
  scenario      Scenario  @relation(fields: [scenarioId], references: [id])
  user          User?     @relation(fields: [userId], references: [id])
  @@unique([scenarioId, userId])
}

model AircraftProfile {
  id            String    @id @default(cuid())
  aircraftType  String    @unique
  displayName   String?
  vSpeeds       String?   // JSON stored as text
  flapPositions String?   // JSON stored as text
  approachSpeeds String?  // JSON stored as text
  weights       String?   // JSON stored as text
  performance   String?   // JSON stored as text
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
}

model UserProfile {
  id            String    @id @default(cuid())
  userId        String
  defaultAircraft String?
  preferredAirport String?
  trainingGoals String?   // JSON stored as text
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
  user          User      @relation(fields: [userId], references: [id])
  @@unique([userId])
}
```

## Phase 3: Fastify API Implementation

### 3.1 Server Setup

**`src/app.ts`**

```typescript
import Fastify from 'fastify';
import cors from '@fastify/cors';
import sensible from '@fastify/sensible';
import rateLimit from '@fastify/rate-limit';
import websocket from '@fastify/websocket';
import { registerSwagger } from './plugins/swagger';

export async function createApp() {
  const app = Fastify({
    logger: {
      level: process.env.LOG_LEVEL || 'info'
    }
  });

  await app.register(cors, {
    origin: process.env.DASHBOARD_URL || 'http://localhost:3000'
  });

  await app.register(sensible);
  await app.register(rateLimit, { max: 100, timeWindow: '1 minute' });
  await app.register(websocket);
  await registerSwagger(app);

  app.setErrorHandler((error, request, reply) => {
    app.log.error(error);
    reply.status(error.statusCode || 500).send({
      error: error.message,
      statusCode: error.statusCode || 500
    });
  });

  return app;
}
```

**`src/server.ts`**

```typescript
import { createApp } from './app';

async function main() {
  const app = await createApp();
  const port = parseInt(process.env.PORT || '3001');
  const host = '0.0.0.0';

  await app.listen({ port, host });
  console.log(`Server listening on http://${host}:${port}`);
  console.log(`API docs: http://${host}:${port}/docs`);
}

main().catch(console.error);
```

### 3.2 Swagger Configuration

**`src/plugins/swagger.ts`**

```typescript
import { FastifyInstance } from 'fastify';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';

export async function registerSwagger(app: FastifyInstance) {
  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Stratum Flight Training API',
        description: 'X-Plane Flight Training System API Documentation',
        version: '1.0.0'
      },
      servers: [
        { url: 'http://localhost:3001', description: 'Local Development' }
      ],
      tags: [
        { name: 'Scenarios', description: 'Training scenarios' },
        { name: 'Sessions', description: 'Training sessions' },
        { name: 'Users', description: 'User management' },
        { name: 'Aircraft', description: 'Aircraft profiles' },
        { name: 'Telemetry', description: 'Flight telemetry' },
        { name: 'Challenges', description: 'Challenge scenarios' },
        { name: 'Thresholds', description: 'Landing thresholds' }
      ]
    }
  });

  await app.register(swaggerUi, {
    routePrefix: '/docs',
    uiConfig: {
      docExpansion: 'list',
      deepLinking: true
    }
  });
}
```

### 3.3 Route Example

**`src/routes/scenarios.ts`**

```typescript
import { FastifyInstance } from 'fastify';
import { ScenarioRepository } from '../repositories/scenario.repository';

export async function scenarioRoutes(app: FastifyInstance) {
  const scenarioRepo = new ScenarioRepository();

  app.get('/api/scenarios', {
    schema: {
      description: 'List all training scenarios',
      tags: ['Scenarios'],
      querystring: {
        type: 'object',
        properties: {
          includeChallenges: { type: 'boolean', default: false }
        }
      }
    }
  }, async (request, reply) => {
    const { includeChallenges } = request.query as any;
    const scenarios = await scenarioRepo.list({ includeChallenges });
    return { scenarios, total: scenarios.length };
  });

  app.get('/api/scenarios/:id', {
    schema: {
      description: 'Get detailed scenario information',
      tags: ['Scenarios'],
      params: {
        type: 'object',
        required: ['id'],
        properties: { id: { type: 'string' } }
      }
    }
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const scenario = await scenarioRepo.findById(id);
    if (!scenario) {
      return reply.status(404).send({ error: 'Scenario not found' });
    }
    return scenario;
  });

  app.post('/api/scenarios/:id/launch', {
    schema: {
      description: 'Launch a training scenario',
      tags: ['Scenarios'],
      params: {
        type: 'object',
        required: ['id'],
        properties: { id: { type: 'string' } }
      },
      body: {
        type: 'object',
        properties: {
          userInfo: {
            type: 'object',
            properties: {
              firstName: { type: 'string' },
              lastName: { type: 'string' },
              companyName: { type: 'string' }
            }
          },
          aircraft: { type: 'string' },
          airport: { type: 'string' },
          runway: { type: 'string' }
        }
      }
    }
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const options = request.body as any;
    const process = await scenarioRepo.launch(id, options);
    return {
      status: 'launched',
      scenarioId: id,
      processId: process.pid,
      startedAt: new Date().toISOString()
    };
  });
}
```

## Phase 4: Real-Time (WebSocket)

### 4.1 WebSocket Topics

```
ws://localhost:3001/ws

# Subscribe to session telemetry:
{"action": "subscribe", "topic": "telemetry/{sessionId}"}

# Subscribe to session status:
{"action": "subscribe", "topic": "status/{sessionId}"}

# Incoming messages:
{"topic": "telemetry/{sessionId}", "data": {...}}
{"topic": "status/{sessionId}", "data": {...}}
```

### 4.2 WebSocket Handler

**`src/websocket/handler.ts`**

```typescript
import { WebSocket } from 'ws';
import { EventEmitter } from 'events';

export class WebSocketHandler extends EventEmitter {
  private clients: Map<string, { ws: WebSocket; subscriptions: Set<string> }> = new Map();

  constructor() {
    super();
    this.on('telemetry', this.broadcastTelemetry.bind(this));
    this.on('status', this.broadcastStatus.bind(this));
  }

  addClient(ws: WebSocket, clientId: string) {
    this.clients.set(clientId, { ws, subscriptions: new Set() });
    ws.on('message', (data) => this.handleMessage(clientId, data.toString()));
    ws.on('close', () => this.clients.delete(clientId));
  }

  private handleMessage(clientId: string, message: string) {
    const { action, topic } = JSON.parse(message);
    if (action === 'subscribe' && topic) {
      this.clients.get(clientId)?.subscriptions.add(topic);
    }
  }

  private broadcastTelemetry(data: any) {
    const topic = `telemetry/${data.sessionId}`;
    this.broadcast(topic, { topic, data });
  }

  private broadcastStatus(data: any) {
    const topic = `status/${data.sessionId}`;
    this.broadcast(topic, { topic, data });
  }

  private broadcast(topic: string, payload: any) {
    this.clients.forEach((client) => {
      if (client.subscriptions.has(topic) && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(JSON.stringify(payload));
      }
    });
  }
}
```

### 4.3 Telemetry Storage

Telemetry samples are stored directly to SQLite during capture:

```typescript
async function storeTelemetrySample(sample: TelemetrySample) {
  await prisma.telemetrySample.create({
    data: {
      sessionId: sample.sessionId,
      timestamp: new Date(sample.timestamp),
      latitude: sample.latitude,
      longitude: sample.longitude,
      altitudeMsl: sample.altitudeMsl,
      altitudeAgl: sample.altitudeAgl,
      groundspeed: sample.groundspeed,
      vvi: sample.vvi,
      indicatedAirspeed: sample.indicatedAirspeed,
      pitch: sample.pitch,
      roll: sample.roll,
      heading: sample.heading,
      throttle: sample.throttle,
      flaps: sample.flaps,
      elevatorTrim: sample.elevatorTrim,
      rpm: sample.rpm,
      mixture: sample.mixture,
      prop: sample.prop,
      sampleIndex: sample.sampleIndex
    }
  });
}
```

## Phase 5: Testing

### 5.1 Jest Configuration

**`jest.config.ts`**

```typescript
export default {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.ts'],
  collectCoverageFrom: ['src/**/*.ts', '!src/**/*.d.ts'],
  coverageDirectory: 'coverage',
  setupFilesAfterEnv: ['<rootDir>/tests/setup.ts'],
  testTimeout: 10000
};
```

### 5.2 Example Test

**`tests/routes/scenarios.test.ts`**

```typescript
import { createApp } from '../../src/app';

describe('Scenario Routes', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await createApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/scenarios should return scenarios list', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/scenarios'
    });
    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body).toHaveProperty('scenarios');
    expect(Array.isArray(body.scenarios)).toBe(true);
  });
});
```

## Phase 6: Data Migration

### 6.1 Migration Script

**`scripts/migrate-json.ts`**

```typescript
import { PrismaClient } from '@prisma/client';
import fs from 'fs';

const prisma = new PrismaClient();

interface LegacySession {
  sessionId: string;
  sessionType: string;
  scenarioId: string | null;
  startTime: string;
  endTime: string;
  duration: number;
  aircraft: string;
  airport: string | null;
  runway: string | null;
  conditions: any;
  userInfo: any;
  maneuvers: { completed: any[] };
  result: any;
  stats: any;
}

async function migrate() {
  const legacyData = JSON.parse(
    fs.readFileSync('./data/flight_logs.json', 'utf-8')
  ) as { sessions: LegacySession[] };

  for (const session of legacyData.sessions) {
    await prisma.session.create({
      data: {
        sessionType: session.sessionType.toUpperCase(),
        scenarioId: session.scenarioId,
        startTime: new Date(session.startTime),
        endTime: new Date(session.endTime),
        duration: session.duration,
        aircraft: session.aircraft,
        airport: session.airport,
        runway: session.runway,
        conditions: JSON.stringify(session.conditions),
        userInfo: session.userInfo ? JSON.stringify(session.userInfo) : null,
        result: session.result ? JSON.stringify(session.result) : null,
        metrics: session.stats ? JSON.stringify(session.stats) : null,
        maneuvers: {
          create: session.maneuvers.completed.map(m => ({
            maneuverId: m.maneuverId,
            maneuverName: m.maneuverName,
            category: m.category,
            startTime: new Date(m.startTime),
            endTime: new Date(m.endTime),
            duration: m.duration,
            quality: m.quality ? JSON.stringify(m.quality) : null,
            metrics: m.landingMetrics ? JSON.stringify(m.landingMetrics) : null
          }))
        }
      }
    });
  }
  console.log(`Migrated ${legacyData.sessions.length} sessions`);
}

migrate()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
```

## Estimated Timeline

| Phase | Duration | Description |
|-------|----------|-------------|
| 1. Foundation | 1 week | TypeScript, SQLite, Fastify setup |
| 1B. Auth | 1 week | Abstract auth layer, BasicAuthProvider, Svelte login |
| 2. Cloud Catalog | 0.5 week | Fly.io + Fly Postgres + Express API |
| 2B. Import + Deep Link | 0.5 week | Local import + protocol handler |
| 3. Documentation | 0.5 week | Swagger UI |
| 4. Testing | 1 week | Integration tests |
| 5. Migration | 0.5 week | Data migration script |
| 6. Installer | 1 week | Electron/installer build |

**Total: ~5.5-6 weeks**

## Auth Implementation Timeline

| Day | Tasks |
|-----|-------|
| 1 | Prisma schema (users, sessions tables), BasicAuthProvider |
| 2 | Fastify auth routes (login, register, refresh, logout) |
| 3 | JWT middleware, protect routes |
| 4 | Svelte login component, cookie handling |
| 5 | Demo user seed, password validation, testing |
| 6-7 | Buffer, Auth0 preparation (Entra config placeholder) |

## Key Differences: PostgreSQL vs SQLite

| Component | PostgreSQL Version | SQLite Version |
|-----------|-------------------|----------------|
| Database | `Stratum` (PostgreSQL) | `stratum.db` (file) |
| Services | PostgreSQL + Mosquitto containers | None (embedded) |
| Dependencies | Docker Desktop | Node.js only |
| Connection | `postgresql://...` | `file:./data/stratum.db` |
| Migration | `prisma migrate` | `prisma db push` |
| Backup | `pg_dump` | Copy file |
| Memory Usage | ~100-200MB | ~10-20MB |
| Installation Time | 2-3 minutes | <30 seconds |

## API Documentation Endpoints

| Endpoint | Description |
|----------|-------------|
| `GET /docs` | Swagger UI (interactive) |
| `GET /docs/json` | OpenAPI schema (JSON) |
| `GET /docs/yaml` | OpenAPI schema (YAML) |

## Running the System

```bash
# Install dependencies
npm install

# Initialize SQLite database (creates data/stratum.db)
npx prisma db push

# Run development server
npm run dev

# View API docs
open http://localhost:3001/docs
```

## Installation & Distribution

### Why SQLite for End Users

| Aspect | PostgreSQL (Docker) | SQLite (Embedded) |
|--------|---------------------|-------------------|
| **Installation** | Docker Desktop + 2-3 min startup | Single installer, <30 sec |
| **Disk space** | ~500MB (Postgres + Mosquitto + images) | ~50MB |
| **Permissions** | May need Docker/DB admin rights | User-level install |
| **Backup** | Database dump required | Copy single file |
| **Services** | 2-3 background services | 0 background services |
| **Memory** | ~100-200MB server overhead | ~10-20MB cache |

### Database Size Estimates

| Flights | Estimated Size | Notes |
|---------|----------------|-------|
| 10 | ~10 MB | Minimal telemetry |
| 100 | ~100 MB | ~1.8M telemetry samples |
| 500 | ~500 MB | Reasonable for 2-3 years |
| 1,000 | ~1 GB | Edge case, still works |

For a typical user flying 2-3 times per week:
- **1 year**: ~100-150 flights = ~100-150 MB
- **5 years**: ~500-750 flights = ~500-750 MB

### Installation Options

| Platform | Approach | Tools |
|----------|----------|-------|
| **Windows** | Desktop installer | NSIS, Inno Setup, or Electron Builder |
| **macOS** | DMG with drag-drop | Electron Builder (notarization required) |
| **Linux** | AppImage or .deb | Electron Builder |
| **Advanced Users** | npm global install | `npm install -g stratum-training` |

### Recommended Distribution Strategy

```
┌─────────────────────────────────────────────────────────────┐
│                 STRATUM TRAINING SYSTEM                      │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌─────────────────────────────────────────────────────┐    │
│  │  ELECTRON/Tauri Wrapper (Optional)                  │    │
│  │  • System tray app for start/stop                   │    │
│  │  • Auto-update mechanism                            │    │
│  │  • Status indicator (running/stopped)               │    │
│  │  • Configuration UI                                 │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                              │
│  ┌─────────────────────────────────────────────────────┐    │
│  │  Core Application                                   │    │
│  │  • Node.js + TypeScript                             │    │
│  │  • SQLite database (single file)                    │    │
│  │  • Fastify API server                               │    │
│  │  • Svelte dashboard (embedded)                      │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                              │
│  ┌─────────────────────────────────────────────────────┐    │
│  │  Resources                                          │    │
│  │  • FlyWithLua script (installs to X-Plane)         │    │
│  │  • Scenarios/*.json (training scenarios)           │    │
│  │  • data/stratum.db (database)                      │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### Directory Structure (After Migration)

```
stratum-training/
├── bin/
│   ├── start.sh           # Linux/macOS start script
│   ├── start.bat          # Windows start script
│   └── stratumn.exe       # Optional Electron wrapper
├── data/
│   ├── stratum.db         # SQLite database (auto-created)
│   └── telemetry/         # Telemetry files (optional)
├── scenarios/             # Training scenario definitions
├── flywithlua/
│   └── compatible-hud.lua # X-Plane plugin
├── dashboard/             # Compiled Svelte dashboard
├── src/                   # TypeScript source
├── package.json
└── README.md
```

### Installation Steps (End User)

**Option A: Direct Install**

```bash
# Download installer or extract archive
tar -xzf stratum-training.tar.gz
cd stratum-training

# Run (requires Node.js 18+)
npm install
npm start
```

**Option B: With Electron Wrapper**

```bash
# Download stratum-setup.exe (Windows)
# or stratum.dmg (macOS)
# or stratum.AppImage (Linux)

# Double-click to install
# Launch from desktop shortcut or application menu
```

### Backup & Restore

**Backup** (user-initiated):
```bash
# Copy the database file
cp data/stratum.db ~/stratum-backup.db

# Or use built-in backup command
npm run backup
```

**Restore**:
```bash
# Replace database file
cp ~/stratum-backup.db data/stratum.db
```

## Phase 2: Cloud Catalog + Import (0.5 week after Phase 1)

### Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│ FLY.IO (api.stratum.training)                                   │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────┐  ┌──────────────┐  ┌─────────────────────┐   │
│  │ Express API  │  │ Fly Postgres │  │  Fly Volume         │   │
│  │ (:8080)      │  │   (Stratum)  │  │  /scenarios         │   │
│  │ • Catalog    │  │              │  │  • .json files      │   │
│  │ • Launch     │  │              │  │  • thumbnails       │   │
│  │   tokens     │  │              │  │                     │   │
│  └──────────────┘  └──────────────┘  └─────────────────────┘   │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│ LOCAL DEVICE                                                     │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ Fastify (:3001)                                         │   │
│  │ • GET /api/cloud/catalog - Browse cloud scenarios       │   │
│  │ • POST /api/cloud/import/:id - Import scenario          │   │
│  │ • POST /api/launch/remote/:id - Deep link handler       │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                  │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ Scenario Storage                                        │   │
│  │ scenarios/imported/*.json - Imported from cloud         │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Cloud API Endpoints

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/api/catalog` | List public scenarios |
| GET | `/api/catalog/:id` | Get scenario details |
| POST | `/api/launch/:id` | Generate launch token (5 min expiry) |
| GET | `/scenarios/:id.json` | Download scenario JSON |

### Local API Endpoints

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | `/api/cloud/catalog` | Browse cloud scenarios |
| POST | `/api/cloud/import/:id` | Import scenario to local |
| POST | `/api/launch/remote/:id` | Handle deep link |

### Deep Link Flow

1. User clicks "Start" on cloud catalog
2. Cloud generates token: `POST /api/launch/:id` → `{ token, expiresAt }`
3. Browser opens: `stratum://launch?token=abc&id=:id`
4. Local app opens, validates token
5. Scenario downloads (if needed) and launches

### Protocol Handler Registration (Auto on First Run)

**Windows:**
```javascript
const { exec } = require('child_process');
exec('reg add "HKCR\\stratum" /v URLProtocol /t REG_SZ /d "" /f');
exec('reg add "HKCR\\stratum\\shell\\open\\command" /ve /t REG_SZ /d "\"C:\\Program Files\\Stratum\\stratum.exe\" \"%1\"" /f');
```

**macOS:** Handled via electron-builder CFBundleURLTypes

**Linux:** .desktop file with MimeType=x-scheme-handler/stratum

### Files to Create (Cloud)

```
cloud/
├── fly.toml                    # Fly.io config
├── Dockerfile
├── package.json
├── src/
│   ├── index.js               # Express server
│   ├── routes/
│   │   ├── catalog.js
│   │   └── launch.js
│   └── db/
│       └── postgres.js
└── scenarios/                  # Scenario JSON files (Fly Volume)
```

### Files to Create (Local additions)

```
src/
├── routes/
│   └── cloud.ts               # Cloud catalog endpoints
├── services/
│   ├── scenario-import.ts     # Download + save scenarios
│   └── launch-validator.ts    # Token validation
├── deep-link/
│   └── handler.ts             # Protocol registration
└── types/
    └── catalog.ts             # Shared types
```

## Key Files to Create (Local)

| File | Purpose |
|------|---------|
| `prisma/schema.prisma` | Database schema (SQLite + PostgreSQL) |
| `prisma/seed.ts` | Seed data (demo user) |
| `src/server.ts` | Entry point |
| `src/app.ts` | Fastify instance |
| `src/plugins/swagger.ts` | Swagger configuration |
| `src/plugins/auth.ts` | JWT validation middleware |
| `src/routes/*.ts` | API routes |
| `src/routes/auth.ts` | Login, register, refresh, logout |
| `src/websocket/handler.ts` | WebSocket handler |
| `src/auth/index.ts` | Auth factory + interface exports |
| `src/auth/types.ts` | TypeScript interfaces (User, AuthResult) |
| `src/auth/basic-provider.ts` | Demo provider (bcrypt + JWT) |
| `src/auth/auth0-provider.ts` | Auth0 placeholder (Entra SSO) |
| `src/routes/cloud.ts` | Cloud catalog endpoints |
| `src/services/scenario-import.ts` | Download + save scenarios |
| `src/services/launch-validator.ts` | Token validation |
| `src/deep-link/handler.ts` | Protocol registration |
| `scripts/migrate-json.ts` | Legacy data migration |
| `tests/**/*.test.ts` | Test files |
| `bin/start.sh` | Linux/macOS start script |
| `bin/start.bat` | Windows start script |
| `dashboard/src/components/Login.svelte` | Login UI |

## Key Files to Create (Cloud)

| File | Purpose |
|------|---------|
| `cloud/fly.toml` | Fly.io configuration |
| `cloud/Dockerfile` | Container image |
| `cloud/src/index.js` | Express server |
| `cloud/src/routes/catalog.js` | Catalog endpoints |
| `cloud/src/routes/launch.js` | Launch token generation |
| `cloud/src/db/postgres.js` | PostgreSQL connection |
| `cloud/www/catalog/index.html` | Simple catalog UI |

## Related Documentation

- `docs/SYSTEM-ARCHITECTURE.md` - Current system architecture
- `AGENTS.md` - Development guidelines
- `CLAUDE.md` - Full development context
