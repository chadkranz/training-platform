---
title: Architectural Decision Records (ADR)
purpose: |
  This document catalogs key architectural decisions made during the development of the Stratum Training Platform.
  Each entry records when a decision was made, what was decided, and the rationale behind it.
  This serves as a historical record and helps new team members understand why certain choices were made.
note: |
  Keep each log entry brief and focused. Use one paragraph per decision.
  Avoid verbose explanations - link to detailed docs if needed.
  This prevents the document from becoming unwieldy over time.
---

# Architectural Decision Log

## 2026-01-09: Node.js 20 LTS Selected

**Decision**: Use Node.js 20 LTS as the runtime environment.

**Rationale**: Node.js 20 LTS provides the best balance of stability, security, and modern features for production systems. It offers significant performance improvements over Node.js 18, better ES module support, enhanced TypeScript integration, and LTS support until April 2026. While Node.js 21+ has newer features, LTS versions are more appropriate for production training systems where stability and security are paramount. The project already supports Node.js 18+ in package.json, making the upgrade straightforward.

## 2026-01-09: Fastify Framework with TypeBox Schemas

**Decision**: Use Fastify as the web framework with TypeBox for API schema validation.

**Rationale**: Fastify provides excellent performance, built-in TypeScript support, and comprehensive plugin ecosystem. TypeBox enables runtime type validation that matches TypeScript types, ensuring API contracts are enforced. This combination provides better developer experience and runtime safety compared to Express with separate validation libraries.

## 2026-01-09: Prisma ORM with Driver Adapters

**Decision**: Use Prisma ORM with driver adapters for database abstraction.

**Rationale**: Prisma provides type-safe database access with excellent developer experience. PostgreSQL offers robust production features while maintaining full type safety across all environments.

## 2026-01-09: TypeScript Strict Mode

**Decision**: Enable full TypeScript strict mode across the codebase.

**Rationale**: Strict mode catches potential runtime errors at compile time, improves code maintainability, and provides better IDE support. While it requires more upfront typing effort, it significantly reduces bugs in a complex system like a flight training platform where reliability is critical.

## 2026-01-09: PostgreSQL 16 for All Environments

**Decision**: Use PostgreSQL 16 for both development and production environments.

**Rationale**: PostgreSQL 16 (released September 2023) provides the latest LTS features including improved performance, enhanced JSON support, better concurrency handling, and comprehensive SQL standard compliance. It offers consistent behavior across all environments, eliminating development/production discrepancies. Docker Compose provides PostgreSQL 16 via postgres:16-alpine for development, ensuring feature parity between local and production deployments. This choice maximizes compatibility with modern Node.js 20 LTS and Prisma ORM while providing enterprise-grade database capabilities.

## 2026-01-09: Docker Compose for Development Database

**Decision**: Use Docker Compose to provide PostgreSQL and pgAdmin for local development.

**Rationale**: Docker Compose enables consistent, isolated development environments without requiring developers to install database software locally. pgAdmin provides a web-based database management interface. This approach works across different operating systems and simplifies onboarding new developers.

## 2026-01-09: Redis with In-Memory Mock Fallback

**Decision**: Use Redis for pub/sub messaging with automatic fallback to in-memory mock.

**Rationale**: Redis provides reliable pub/sub for real-time telemetry distribution. The mock fallback ensures the application works without Redis during development or in constrained environments. This provides flexibility for different deployment scenarios while maintaining real-time capabilities when Redis is available.

## 2026-01-09: Modular X-Plane Integration with Redis Pub/Sub

**Decision**: Implement X-Plane integration as a modular service using Redis pub/sub for communication.

**Rationale**: Modular architecture allows the flight simulator to run on a separate machine from the API server. Redis pub/sub enables reliable message passing between components. This supports both local development (everything on one machine) and distributed deployment (simulator on one device, API on another).

## 2026-01-09: Hybrid Lua HUD Approach

**Decision**: Keep existing compatible HUD while creating new enhanced stratum-hud.lua.

**Rationale**: Backward compatibility ensures existing users aren't broken during transition. The new HUD can leverage full backend integration while maintaining support for legacy installations. This gradual migration approach minimizes disruption.

## 2026-01-09: SvelteKit Dashboard (Future)

**Decision**: Plan to rebuild the dashboard using SvelteKit.

**Rationale**: SvelteKit provides modern React-like developer experience with better performance and smaller bundle sizes. It offers excellent TypeScript support and server-side rendering capabilities needed for a real-time training dashboard. The rebuild allows for a clean, modern UI architecture.

## 2026-01-09: Hybrid Voice Recognition

**Decision**: Use Google Cloud Speech for production with Web Speech API fallback.

**Rationale**: Google Cloud provides high accuracy for aviation phraseology recognition in production. Web Speech API offers offline capability as a fallback, ensuring the system works even without internet connectivity. This provides both quality and reliability.

## 2026-01-09: EventEmitter Pattern for Services

**Decision**: Use Node.js EventEmitter for all internal service communication.

**Rationale**: EventEmitter provides loose coupling between services, making the system more modular and testable. It follows Node.js conventions and enables easy mocking for unit tests. This pattern scales well and makes it easy to add new services without tight dependencies.

## 2026-01-09: JWT with Multiple Auth Providers

**Decision**: Implement JWT authentication with support for Basic Auth and future Auth0 integration.

**Rationale**: JWT provides stateless authentication suitable for API-first architecture. Support for multiple providers allows flexibility in deployment scenarios (simple basic auth for development, enterprise Auth0 for production). This approach scales from single-user development to multi-tenant production use.

## 2026-01-09: Comprehensive Telemetry Collection

**Decision**: Collect 34+ datarefs from X-Plane including position, speed, controls, environment, and landing gear.

**Rationale**: Comprehensive telemetry enables detailed flight analysis, accurate scoring, and rich debriefing capabilities. Aviation training requires precise data for proper evaluation of pilot performance. This data foundation supports both current features and future AI-powered analysis.

## 2026-01-09: AI Debriefing with Gemini

**Decision**: Integrate Google Gemini for AI-powered flight debriefing.

**Rationale**: Gemini provides advanced language understanding needed for contextual flight analysis. AI debriefing can identify patterns and provide personalized feedback that human instructors might miss. This enhances the training value beyond traditional scoring systems.