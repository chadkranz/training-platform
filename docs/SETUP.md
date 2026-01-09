# Stratum Training Platform - Development Setup Guide

This guide covers the complete setup process for local development and testing.

## Prerequisites

Before starting, ensure you have:

- **Node.js 18+** ([Download](https://nodejs.org/))
- **Docker & Docker Compose** ([Download](https://docs.docker.com/get-docker/))
- **Git** for version control
- **X-Plane 12** (optional, for full flight simulation testing)

## Quick Setup (5 minutes)

### 1. Clone and Install Dependencies

```bash
git clone <repository-url>
cd training-platform
npm install
```

### 2. Start Database Services

```bash
cd .database
docker compose up -d
cd ..
```

Wait ~30 seconds for PostgreSQL to initialize.

### 3. Initialize Database Schema

```bash
npm run prisma:push
```

### 4. Start Development Server

```bash
npm run dev
```

🎉 **Done!** Your API server is now running at http://localhost:3001

## Accessing Services

| Service | URL | Credentials |
|---------|-----|-------------|
| **API Server** | http://localhost:3001 | - |
| **Swagger Docs** | http://localhost:3001/docs | - |
| **Database Admin** | http://localhost:5050 | admin@stratum.dev / admin123 |
| **Prisma Studio** | http://localhost:5555 | - |

## Environment Configuration

The `.env` file contains all necessary configuration for development:

```bash
# Application
NODE_ENV=development
PORT=3001
LOG_LEVEL=info

# Database
DATABASE_PROVIDER=postgresql
DATABASE_URL="postgresql://stratum_user:stratum_password@localhost:5432/stratum_dev?schema=public"

# Redis (mock for development)
USE_MOCK_REDIS=true

# Authentication
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
AUTH_PROVIDER=basic

# Frontend
DASHBOARD_URL=http://localhost:3000
```

## Database Management

### Using pgAdmin (Web Interface)

1. Open http://localhost:5050
2. Login with `admin@stratum.dev` / `admin123`
3. Right-click "Servers" → "Register" → "Server"
4. Configure connection:
   - **Name**: Stratum Dev
   - **Host**: localhost
   - **Port**: 5432
   - **Username**: stratum_user
   - **Password**: stratum_password
   - **Database**: stratum_dev

### Using Prisma Studio

```bash
npm run prisma:studio
```

Opens a web-based database explorer at http://localhost:5555.

### Database Schema

The schema uses PostgreSQL for both development and production:

- **Users**: Pilot accounts and authentication
- **Sessions**: Flight training sessions
- **Scenarios**: Training scenarios and exercises
- **Telemetry**: Real-time flight data
- **Progress**: Learning progress tracking

## API Testing

### Health Check

```bash
curl http://localhost:3001/api/health
```

Expected response:
```json
{
  "status": "healthy",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "uptime": 123.456,
  "environment": "development"
}
```

### Swagger Documentation

Open http://localhost:3001/docs to:

- Browse all API endpoints
- View request/response schemas
- Test endpoints interactively
- Download OpenAPI specification

### Example API Calls

```bash
# List all scenarios
curl http://localhost:3001/api/scenarios

# Get health status
curl http://localhost:3001/api/health

# Check readiness
curl http://localhost:3001/api/ready
```

## Development Workflow

### Running Tests

```bash
# All tests
npm test

# Watch mode
npm run test:watch

# With coverage
npm run test:coverage
```

### Code Quality

```bash
# Lint code
npm run lint

# Auto-fix issues
npm run lint:fix

# Build project
npm run build
```

### Database Operations

```bash
# Generate Prisma client
npm run prisma:generate

# Reset and reseed (if seed script exists)
npm run prisma:push
npm run prisma:seed
```

## X-Plane Integration (Optional)

For full flight simulation testing:

1. **Install FlyWithLua NG** in X-Plane
2. **Copy HUD script**:
   ```bash
   cp lua/stratum-hud.lua /path/to/X-Plane/Resources/plugins/FlyWithLua/Scripts/
   ```
3. **Start X-Plane** and load an aircraft
4. **Verify connection**: The HUD should appear and connect to your API server

## Troubleshooting

### Database Won't Start

```bash
# Check container status
cd .database
docker compose ps

# View detailed logs
docker compose logs postgres

# Restart services
docker compose restart
```

### Server Won't Start

```bash
# Check environment variables
cat .env

# Verify database connectivity
npm run prisma:studio

# Check for port conflicts
lsof -i :3001

# Verify TypeScript compilation
npm run build
```

### API Returns Errors

```bash
# Check server logs (in another terminal)
npm run dev

# Test basic connectivity
curl http://localhost:3001/api/health

# Check database readiness
curl http://localhost:3001/api/ready
```

### Reset Everything

**⚠️ WARNING: This destroys all data**

```bash
# Stop and remove containers
cd .database
docker compose down -v

# Clean application
cd ..
rm -rf node_modules package-lock.json
rm -f .env  # Recreate if needed
npm install
```

## Advanced Configuration

### Using Local PostgreSQL Instead of Docker

If you prefer to install PostgreSQL locally instead of using Docker:

1. Install PostgreSQL on your system
2. Create a database named `stratum_dev`
3. Create a user `stratum_user` with password `stratum_password`
4. Grant the user full access to the database
5. Update `.env`:
```bash
DATABASE_URL="postgresql://stratum_user:stratum_password@localhost:5432/stratum_dev?schema=public"
```

### Enabling Real Redis

```bash
# Install Redis locally or via Docker
docker run -d -p 6379:6379 redis:alpine

# Update .env
USE_MOCK_REDIS=false
REDIS_URL="redis://localhost:6379"
```

### Custom Port Configuration

Edit `.env`:
```bash
PORT=3002  # Change API port
```

Update Docker Compose for database:
```yaml
ports:
  - "5433:5432"  # Custom PostgreSQL port
```

## Development Tips

- **Hot Reload**: Server restarts automatically on file changes
- **Type Safety**: Full TypeScript support with strict checking
- **API Documentation**: Always up-to-date via Swagger
- **Database GUI**: Use pgAdmin or Prisma Studio for data exploration
- **Testing**: Write tests alongside features using Jest

## Next Steps

1. **Explore the API**: Visit http://localhost:3001/docs
2. **Run tests**: `npm test`
3. **Connect X-Plane**: Follow the integration guide above
4. **Start developing**: Modify code and see changes live

For more information, see:
- `docs/ARCHITECTURE-OVERVIEW.md` - System architecture
- `docs/AGENTS.md` - Development guidelines for AI agents
- `README.md` - Project overview and quick reference