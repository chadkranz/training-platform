# AGENTS.md - Development Guidelines for X-Plane Flight Training System

This document provides essential information for agentic coding agents working in this repository.

## Build/Lint/Test Commands

### Core Commands
```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage

# Run a single test file
npm test -- touchdown-analyzer.test.js

# Run specific regression tests
npm run test:session-regression
npm run test:telemetry

# Start the application
npm start                 # Legacy landing practice
npm run scenario <id>     # Run specific scenario
npm run dashboard         # Start API + Dashboard (recommended)
npm run api              # API server only
```

### Dashboard Commands
```bash
# From dashboard/ directory
npm run dev              # Development server
npm run build            # Production build
npm run preview          # Preview build
```

## Code Style Guidelines

### Module Pattern
- Use Node.js `EventEmitter` for all modules in `modules/`
- Export classes using `module.exports = ClassName;`
- Import with `const ClassName = require('./module-name');`
- All modules should be testable without X-Plane connection

### File Structure
- Main entry point: `scenario-loader.js`
- Core modules: `modules/*.js` (single-responsibility)
- Tests: `tests/*.test.js` (mirrors module structure)
- Scenarios: `scenarios/*.json`

### Naming Conventions
- **Classes**: PascalCase (`FlightInstructor`, `HUDIntegration`)
- **Files**: kebab-case (`flight-instructor.js`, `hud-integration.js`)
- **Constants**: UPPER_SNAKE_CASE (`THRESHOLDS`, `SCORING_RULES`)
- **Functions/Variables**: camelCase (`provideGuidance`, `altitudeAGL`)
- **Events**: kebab-case with spaces (`guidance`, `training-complete`)

### Import Organization
```javascript
// Node.js built-ins first
const fs = require('fs');
const path = require('path');

// External dependencies
const EventEmitter = require('events');

// Local imports (relative paths, alphabetical)
const GuidanceChecks = require('./guidance-checks');
const NavigationUtils = require('./navigation-utils');
```

### Error Handling
- Use try-catch for async operations that may fail
- Emit error events for module communication: `this.emit('error', error)`
- Log errors with context: `console.error('[MODULE] Error message:', error);`
- Never let errors crash the main training loop

### JSDoc Comments
```javascript
/**
 * Brief description of the class/function
 * 
 * @param {Type} paramName - Description of parameter
 * @returns {Type} Description of return value
 * @throws {Error} Description of error conditions
 */
```

### Event-Driven Architecture
- Modules communicate via events, not direct calls
- Standard event: `{ message, priority }` with priority levels: `critical`, `warning`, `callout`, `info`, `positive`
- Custom events for completion: `training-complete`, `scenario-complete`

### Testing Requirements
- All modules must have corresponding test files
- Use Jest with descriptive `describe`/`test` blocks
- Tests should not require X-Plane (use mock telemetry)
- Test both success and failure cases
- Maintain test coverage above 80%

### Code Organization Principles
1. **Single Responsibility**: Each module has one clear purpose
2. **Dependency Injection**: Pass dependencies via constructor
3. **State Management**: Keep state minimal and well-defined
4. **Configuration**: Use external config files for thresholds/settings
5. **Backward Compatibility**: Maintain public API when refactoring

### Constants and Magic Numbers
- Define constants at module level for aviation values
- Use descriptive names: `VFE_SLOW_FLIGHT = 85` not `SPEED = 85`
- Reference regulations/standards in comments for aviation values
- Centralize thresholds in `landing-thresholds.js`

### Async/Await Pattern
```javascript
async function fetchData() {
  try {
    const result = await someAsyncOperation();
    return result;
  } catch (error) {
    console.error('[MODULE] Failed to fetch data:', error);
    throw error; // Re-throw for caller to handle
  }
}
```

## Project-Specific Guidelines

### Aviation Standards
- Follow FAA ACS (Airman Certification Standards) for scoring
- Use correct aviation terminology and phraseology
- Reference specific regulations (FAR Part 23, Part 61, etc.)
- Maintain aircraft-specific profiles (SR22, C172)

### X-Plane Integration
- Web API (port 8086): READ-ONLY telemetry polling
- UDP (ports 49000-49007): Aircraft control and HUD communication
- Datarefs: Use standardized friendly names in code comments
- Units: Always document units (knots, feet, degrees, etc.)

### Environment Variables
Required for full functionality:
- `GEMINI_API_KEY` - AI debriefings
- `GOOGLE_APPLICATION_CREDENTIALS` or `GOOGLE_CLOUD_API_KEY` - Voice recognition
- `SLACK_WEBHOOK_URL` - Notifications (optional)

## Common Pitfalls to Avoid

1. **Don't modify files in `archive/`** - Historical reference only
2. **Don't change telemetry polling interval** - Fixed at 100ms
3. **Don't commit API keys or secrets** - Use environment variables
4. **Don't use blocking operations** - Keep event loop responsive
5. **Don't ignore TypeScript in comments** - JSDoc types are required

## Quick Debugging

```bash
# Test X-Plane connection
curl http://localhost:8086/api/v1/datarefs

# Analyze session logs
npm run parse-logs

# Run specific test with debugging
node --inspect-brk node_modules/.bin/jest touchdown-analyzer.test.js
```

Remember: This system trains pilots. Code quality directly affects safety and learning outcomes.