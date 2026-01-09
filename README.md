# Stratum Training Platform

Modern X-Plane flight training system with real-time telemetry, scenario-based training, and AI-powered debriefing.

## Features

- **Real-time Telemetry**: Live aircraft data streaming from X-Plane
- **Scenario Training**: Structured flight training scenarios
- **Progress Tracking**: Comprehensive pilot progress analytics
- **AI Debriefing**: Gemini-powered flight analysis and feedback
- **WebSocket Support**: Real-time communication for HUD and dashboards
- **Swagger Documentation**: Complete API documentation
- **Database**: PostgreSQL for both development and production

## Quick Start

### Prerequisites

- Node.js 18+ ([Download](https://nodejs.org/))
- Docker & Docker Compose ([Download](https://docs.docker.com/get-docker/))
- X-Plane 12 (optional, for full functionality)

### 1. Clone and Install

```bash
git clone <repository-url>
cd training-platform
npm install
```

### 2. Database Setup

```bash
# Start PostgreSQL and pgAdmin
cd .database
docker compose up -d

# Wait ~30 seconds for database to initialize
```

### 3. Environment Configuration

The `.env` file is already configured for development. Review it if needed:

```bash
# Key settings (already configured)
NODE_ENV=development
DATABASE_PROVIDER=postgresql
DATABASE_URL="postgresql://stratum_user:stratum_password@localhost:5432/stratum_dev?schema=public"
USE_MOCK_REDIS=true
PORT=3001
```

### 4. Initialize Database

```bash
# Push schema to database
npm run prisma:push

# Optional: Open Prisma Studio to explore data
npm run prisma:studio
```

### 5. Start the Server

```bash
npm run dev
```

## Accessing the Application

- **API Server**: http://localhost:3001
- **Swagger Documentation**: http://localhost:3001/docs
- **Database Admin**: http://localhost:5050 (admin@stratum.dev / admin123)
- **Health Check**: http://localhost:3001/api/health

## API Testing

### Using Swagger UI
1. Open http://localhost:3001/docs
2. Explore endpoints and test interactively

### Using cURL
```bash
# Health check
curl http://localhost:3001/api/health

# List scenarios
curl http://localhost:3001/api/scenarios

# Get specific scenario
curl http://localhost:3001/api/scenarios/{id}
```

### Using Postman
Import the OpenAPI spec from http://localhost:3001/docs/json

## Development Workflow

### Available Scripts

```bash
# Development
npm run dev              # Start dev server with hot reload
npm run build           # Build for production
npm run start           # Start production server

# Database
npm run prisma:generate # Generate Prisma client
npm run prisma:push     # Push schema changes
npm run prisma:studio   # Open database GUI
npm run prisma:seed     # Seed database (if available)

# Quality
npm run lint           # Lint TypeScript files
npm run lint:fix       # Auto-fix linting issues
npm test              # Run all tests
npm run test:watch    # Run tests in watch mode
npm run test:coverage # Run tests with coverage
```

### Project Structure

```
training-platform/
├── src/
│   ├── app.ts              # Fastify app configuration
│   ├── server.ts           # Server entry point
│   ├── types/              # TypeScript definitions
│   ├── services/           # Business logic services
│   ├── routes/             # HTTP route handlers
│   ├── plugins/            # Fastify plugins
│   └── utils/              # Shared utilities
├── prisma/
│   └── schema.prisma       # Database schema
├── .database/              # Development database setup
│   ├── compose.yaml        # Docker Compose for PostgreSQL + pgAdmin
│   └── init.sql           # Database initialization
├── docs/                   # Documentation
├── tests/                  # Test files
├── .env                    # Environment variables
└── package.json
```

### Database Management

#### Using pgAdmin
1. Open http://localhost:5050
2. Login: admin@stratum.dev / admin123
3. Add server connection:
   - Host: localhost
   - Port: 5432
   - Username: stratum_user
   - Password: stratum_password
   - Database: stratum_dev

#### Using Prisma Studio
```bash
npm run prisma:studio
```
Opens a web interface at http://localhost:5555

## Testing

### Unit Tests
```bash
npm test
```

### Integration Tests
```bash
npm run test:integration  # If available
```

### API Testing
Use the Swagger UI or create requests with tools like:
- Postman
- Insomnia
- curl
- httpie

## Environment Variables

### Required for Development
- `DATABASE_URL`: PostgreSQL connection string
- `DATABASE_PROVIDER`: Set to "postgresql"
- `USE_MOCK_REDIS`: Set to "true" (uses in-memory Redis)

### Optional
- `NODE_ENV`: Environment (development/test/production)
- `LOG_LEVEL`: Logging verbosity
- `JWT_SECRET`: JWT signing key
- `GEMINI_API_KEY`: Google Gemini API key for AI debriefing

See `.env.example` for all available options.

## Troubleshooting

### Database Issues
```bash
# Check database containers
cd .database
docker compose ps

# View database logs
docker compose logs postgres

# Restart database
docker compose restart

# Reset database (WARNING: destroys data)
docker compose down -v
docker compose up -d
npm run prisma:push
```

### Server Issues
```bash
# Check environment variables
cat .env

# Verify TypeScript compilation
npm run build

# Check for port conflicts
lsof -i :3001
```

### Connection Issues
```bash
# Test database connection
npm run prisma:studio

# Test API health
curl http://localhost:3001/api/health
```

## X-Plane Integration

For full functionality with X-Plane:

1. Install FlyWithLua NG
2. Place `lua/stratum-hud.lua` in X-Plane's plugins folder
3. Start X-Plane and load a flight
4. The HUD will appear and connect to the training platform

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make changes following the established patterns
4. Add tests for new functionality
5. Run `npm run lint && npm test` before submitting
6. Submit a pull request

## Architecture Overview

- **Backend**: Fastify (Node.js/TypeScript)
- **Database**: PostgreSQL with Prisma ORM
- **Real-time**: WebSocket + Redis Pub/Sub
- **API**: REST with OpenAPI/Swagger documentation
- **Auth**: JWT with multiple provider support
- **AI**: Google Gemini integration

See `docs/ARCHITECTURE-OVERVIEW.md` for detailed architecture information.

## License

MIT License - see LICENSE file for details.

## Support

- Documentation: `docs/` directory
- API Reference: http://localhost:3001/docs (when running)
- Issues: GitHub Issues
- Discussions: GitHub Discussions