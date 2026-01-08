# X-Plane Flight Training System - Architecture Reference

> **Purpose**: This document provides a high-level understanding of how the system works. Designed for use as Claude project context.

## Core Architecture: Dual-Channel Communication

**IMPORTANT**: This system does NOT just use the X-Plane Web API. It uses a dual-channel architecture:

```
                    ┌─────────────────────────────────────────────┐
                    │           X-PLANE SIMULATOR                 │
                    │                                             │
                    │  ┌─────────────────────────────────────┐   │
                    │  │    FlyWithLua Plugin                 │   │
                    │  │    (compatible-hud.lua)              │   │
                    │  │                                      │   │
                    │  │  • Receives UDP messages (49002)     │   │
                    │  │  • Displays HUD overlay              │   │
                    │  │  • Triggers TTS via XPLMSpeakString  │   │
                    │  │  • Queries apt.dat for runways       │   │
                    │  │  • Injects failures via datarefs     │   │
                    │  │  • Handles PTT for voice recognition │   │
                    │  └─────────────────────────────────────┘   │
                    │                                             │
                    │  ┌─────────────────────────────────────┐   │
                    │  │    X-Plane Core                      │   │
                    │  │                                      │   │
                    │  │  • Web API server (port 8086)        │   │
                    │  │  • UDP command port (49000)          │   │
                    │  │  • Datarefs (flight model state)     │   │
                    │  └─────────────────────────────────────┘   │
                    └───────────────┬─────────────┬───────────────┘
                                    │             │
                         ┌──────────┘             └──────────┐
                         │                                   │
              ┌──────────▼──────────┐           ┌───────────▼───────────┐
              │   HTTP/Web API      │           │     UDP Protocol      │
              │   (Port 8086)       │           │   (Ports 49000-49007) │
              │                     │           │                       │
              │  READ-ONLY          │           │  WRITE + BIDIRECTIONAL│
              │  Telemetry polling  │           │  • Aircraft control   │
              │  • Position         │           │  • HUD messages       │
              │  • Speed            │           │  • PREL positioning   │
              │  • Attitude         │           │  • Failure injection  │
              │  • Engine state     │           │  • Airport queries    │
              │  • Control inputs   │           │  • Voice recognition  │
              └──────────┬──────────┘           └───────────┬───────────┘
                         │                                   │
                         └──────────────┬────────────────────┘
                                        │
                              ┌─────────▼─────────┐
                              │   NODE.JS APP     │
                              │                   │
                              │  scenario-loader  │
                              │  api-server ──────┼─────┐
                              │  modules/         │     │
                              └───────────────────┘     │
                                                        │ HTTP REST API
                                                        │ (Port 5001)
                              ┌─────────────────────────▼───────────────────────────┐
                              │                SVELTE DASHBOARD                     │
                              │                (localhost:3000)                     │
                              │                                                     │
                              │  • Scenario selection & launch                      │
                              │  • Progress tracking & session history              │
                              │  • Aircraft profile configuration                   │
                              │  • Real-time training status polling                │
                              └─────────────────────────────────────────────────────┘
```

## Two Communication Channels

### Channel 1: Web API (HTTP) - READ ONLY

**What it does**: Reads real-time flight data from X-Plane every 100ms

**Port**: 8086 (X-Plane's built-in web server)

**Module**: `xplane-telemetry-webapi.js`

**Data includes**:
- Position (lat, lon, altitude AGL/MSL)
- Speeds (IAS, TAS, groundspeed, vertical speed)
- Attitude (pitch, roll, heading)
- Engine state (throttle, RPM, fuel flow)
- Control positions (flaps, trim, control surfaces)
- Environmental (wind speed/direction)
- Landing gear deflection (for touchdown detection)

**Limitation**: READ-ONLY. Cannot control the aircraft.

### Channel 2: UDP Protocol - WRITE + BIDIRECTIONAL

**What it does**: Controls the aircraft, sends commands, receives responses

**Ports**:
| Port | Direction | Purpose |
|------|-----------|---------|
| 49000 | SEND | X-Plane command port (datarefs, PREL positioning) |
| 49002 | SEND | HUD messages (Node.js → FlyWithLua) |
| 49003 | RECEIVE | Restart signals (FlyWithLua → Node.js) |
| 49004 | SEND | Airport queries (Node.js → FlyWithLua) |
| 49005 | RECEIVE | Airport query responses (FlyWithLua → Node.js) |
| 49006 | RECEIVE | PTT voice commands (FlyWithLua → Node.js) |
| 49007 | RECEIVE | Circuit breaker resets (FlyWithLua → Node.js) |

**Module**: `scenario-loader.js`, `modules/hud-integration.js`

**Used for**:
- **PREL messages** - Position aircraft at exact coordinates
- **Dataref writes** - Set throttle, flaps, trim, heading, velocity
- **Commands** - Pause/unpause simulation, reset weather
- **HUD display** - Send instructor messages for overlay
- **Failure injection** - Set failure datarefs via FlyWithLua
- **Airport data** - Query X-Plane's apt.dat via FlyWithLua

## FlyWithLua's Critical Role

FlyWithLua is NOT just for the HUD display. It's a **bridge** that enables:

1. **HUD Overlay** - Displays instructor messages inside X-Plane cockpit view
2. **Text-to-Speech** - Calls `XPLMSpeakString()` for critical voice callouts
3. **Airport Database Access** - Parses X-Plane's apt.dat files for runway data
4. **Failure Injection** - Writes to failure datarefs (alternator, engine, instruments)
5. **PTT/Voice Recognition** - Detects pilot push-to-talk and relays to Node.js
6. **Circuit Breaker Events** - Custom commands for emergency training scenarios

The Lua script (`compatible-hud.lua`) runs INSIDE X-Plane and has direct access to the X-Plane SDK via datarefs that Node.js cannot access directly.

## Scenario Execution Flow

When a training scenario runs:

```
1. scenario-loader.js reads scenario JSON
                │
                ▼
2. Pause X-Plane via UDP command
   └─ sim/operation/pause_on
                │
                ▼
3. Position aircraft via UDP PREL message
   └─ Sends lat, lon, altitude, heading, airspeed
                │
                ▼
4. Configure aircraft via UDP dataref writes
   └─ Throttle, flaps, mixture, trim, parking brake
                │
                ▼
5. Resume X-Plane via UDP command
   └─ sim/operation/pause_off
                │
                ▼
6. Start telemetry polling (Web API, 100ms interval)
   └─ Reads position, speed, attitude continuously
                │
                ▼
7. Instructor modules analyze telemetry
   └─ FlightPhaseManager, GuidanceChecks, etc.
                │
                ▼
8. Send guidance via UDP to FlyWithLua
   └─ HUD display + optional TTS for critical messages
                │
                ▼
9. On landing/completion, evaluate and save progress
```

## Svelte Dashboard Integration

The web dashboard provides a browser-based interface for scenario management, progress tracking, and system configuration.

```
┌─────────────────────────────────────────────────────────────────┐
│                     WEB BROWSER                                 │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │              SVELTE DASHBOARD                            │   │
│  │              (localhost:3000)                            │   │
│  │                                                          │   │
│  │  • Dashboard.svelte      - Main view, scenario cards     │   │
│  │  • PreflightBriefing.svelte - Launch with options        │   │
│  │  • AttemptLogs.svelte    - Session history viewer        │   │
│  │  • Admin/                - Aircraft & threshold config   │   │
│  └────────────────────────────┬─────────────────────────────┘   │
└───────────────────────────────┼─────────────────────────────────┘
                                │
                          HTTP REST API
                                │
                ┌───────────────▼───────────────┐
                │       API SERVER              │
                │       (localhost:5001)        │
                │       api-server.js           │
                │                               │
                │  GET  /api/dashboard          │◄── Main data source
                │  GET  /api/scenarios          │
                │  GET  /api/challenges         │
                │  POST /api/scenarios/:id/launch│◄── Starts scenario
                │  GET  /api/aircraft           │
                │  PUT  /api/aircraft/:type     │
                │  GET  /api/status             │◄── Polling for updates
                └───────────────┬───────────────┘
                                │
              ┌─────────────────┼─────────────────┐
              │                 │                 │
              ▼                 ▼                 ▼
    ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐
    │ scenarios/*.json│ │ data/flight_    │ │ scenario-loader │
    │                 │ │ logs.json       │ │                 │
    │ Scenario        │ │                 │ │ Spawned child   │
    │ definitions     │ │ Sessions &      │ │ process for     │
    │                 │ │ user profiles   │ │ active training │
    └─────────────────┘ └─────────────────┘ └─────────────────┘
```

### Dashboard Data Flow

1. **Page Load**: Dashboard fetches `/api/dashboard` which returns:
   - All scenarios with progress data merged
   - Statistics (total sessions, success rate)
   - Recent session summaries

2. **Scenario Launch**: User clicks "Start Training" → POST to `/api/scenarios/:id/launch`
   - API server spawns `scenario-loader.js` as child process
   - Dashboard polls `/api/status` for live updates
   - scenario-loader connects to X-Plane via UDP and Web API

3. **Progress Updates**: When training completes:
   - API server writes to `data/flight_logs.json` via FlightLogManager
   - Sessions stored in flat `sessions[]` array with user profiles
   - Legacy data from `user_progress.json` merged for backward compatibility
   - Dashboard refreshes on next page load or manual refresh

### Key API Endpoints

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/dashboard` | GET | Main data source - scenarios + stats + progress |
| `/api/scenarios` | GET | Scenario list (excludes challenges) |
| `/api/scenarios/:id/launch` | POST | Start a training session |
| `/api/challenges` | GET | Challenge scenarios with unlock status |
| `/api/aircraft` | GET | All aircraft profiles (default + custom) |
| `/api/aircraft/:type` | PUT | Update aircraft settings |
| `/api/status` | GET | Current training session state |

### Dashboard Components

**Core Views**
| Component | Purpose |
|-----------|---------|
| `Dashboard.svelte` | Main view with scenario cards, filters, statistics |
| `ScenarioCard.svelte` | Individual scenario display with progress indicator |
| `SessionList.svelte` | Session history list view |
| `SessionRow.svelte` | Individual session entry |
| `SessionDetailModal.svelte` | Detailed session review |
| `AttemptLogs.svelte` | Historical session viewer (backed by flight_logs.json) |

**Analytics & Progress**
| Component | Purpose |
|-----------|---------|
| `UserActivityDashboard.svelte` | User training analytics overview |
| `StatsOverview.svelte` | Aggregated statistics display |
| `LandingQualityCard.svelte` | Landing performance trends and analysis |
| `LandingMetrics.svelte` | Detailed landing metrics breakdown |
| `ManeuverProficiencyCard.svelte` | Proficiency tracking by maneuver type |
| `ManeuverDetail.svelte` | Individual maneuver performance details |
| `CurrencyStatusCard.svelte` | Pilot currency/recency status |
| `EnvironmentalPerformanceCard.svelte` | Performance analysis by conditions (wind, runway) |
| `Leaderboard.svelte` | Multi-user ranking and comparison |
| `UserDetail.svelte` | Individual user statistics |

**Challenges**
| Component | Purpose |
|-----------|---------|
| `ChallengesSection.svelte` | Challenge scenarios listing |
| `ChallengeCard.svelte` | Individual challenge display |
| `ChallengeSeriesCard.svelte` | Challenge series grouping |
| `ChallengeLevelsModal.svelte` | Challenge progression/unlock status |

**Scenario Launch**
| Component | Purpose |
|-----------|---------|
| `PreflightBriefing.svelte` | Pre-scenario briefing display |
| `AirportRunwaySelector.svelte` | Dynamic airport/runway selection |
| `UserInfoForm.svelte` | Pilot name/info entry |
| `FreeflySection.svelte` | Freefly (unscored) mode |
| `StartFreeflyModal.svelte` | Freefly launch configuration |

**Admin & Configuration**
| Component | Purpose |
|-----------|---------|
| `Admin.svelte` | Admin panel container |
| `AircraftProfileEditor.svelte` | Aircraft speeds/flaps/approach config |
| `ThresholdEditor.svelte` | Landing evaluation thresholds |
| `TrainingLevelEditor.svelte` | Training level configuration |

**Utilities**
| Component | Purpose |
|-----------|---------|
| `TelemetryReplay.svelte` | Session telemetry playback |
| `FeedbackModal.svelte` | User feedback submission |

### Data Storage

- **Scenarios**: JSON files in `scenarios/` directory (version controlled)
- **Session Data & Profiles**: `data/flight_logs.json` (primary storage for sessions, user profiles, and maneuver statistics; written by FlightLogManager)
- **Legacy Progress**: `data/user_progress.json` (gitignored, local per machine; read-only for backward compatibility)
- **Aircraft Profiles**: `data/aircraft-profiles.json` (custom overrides)
- **Session Logs**: `logs/MM-DD-YYYY,_HH-MM-SS_*.txt` (human-readable, not used by dashboard)

**Important**: The dashboard reads session history via the API layer, which uses `flight_logs.json` as the primary data source and incorporates legacy data from `user_progress.json` when present. Text log files are for human review and debugging only.

## Key Datarefs

### Written via UDP (Control)

```
Position:
  sim/flightmodel/position/psi          # Heading (radians)
  sim/flightmodel/position/local_vx     # X velocity
  sim/flightmodel/position/local_vz     # Z velocity

Engine:
  sim/cockpit2/engine/actuators/throttle_ratio[0]
  sim/flightmodel/engine/ENGN_mixt[0]   # Mixture
  sim/flightmodel/engine/ENGN_prop[0]   # Propeller

Controls:
  sim/flightmodel/controls/flaprqst     # Flaps
  sim/flightmodel/controls/parkbrake
  sim/flightmodel/controls/elv_trim     # Elevator trim

Failures (via FlyWithLua):
  sim/operation/failures/rel_engfai0    # Engine failure
  sim/operation/failures/rel_genera0    # Alternator 1
  sim/operation/failures/rel_genera1    # Alternator 2
```

### Read via Web API (Telemetry)

```
Speeds:
  sim/cockpit2/gauges/indicators/airspeed_kts_pilot
  sim/cockpit2/gauges/indicators/vvi_fpm_pilot

Position:
  sim/flightmodel/position/latitude
  sim/flightmodel/position/longitude
  sim/flightmodel/position/y_agl        # Altitude AGL
  sim/flightmodel/position/elevation    # Altitude MSL

Attitude:
  sim/flightmodel/position/theta        # Pitch
  sim/flightmodel/position/phi          # Roll
  sim/cockpit2/gauges/indicators/heading_AHARS_deg_mag_pilot

Controls State:
  sim/cockpit2/controls/flap_ratio
  sim/cockpit2/controls/elevator_trim

Engine State:
  sim/cockpit2/engine/actuators/throttle_ratio
  sim/cockpit2/engine/indicators/MPR_in_hg

Touchdown Detection:
  sim/flightmodel2/gear/tire_vertical_deflection_mtr
```

## Project Structure Summary

```
/training-scenario-testing/
├── scenario-loader.js        # MAIN ENTRY - Runs training scenarios
├── api-server.js             # REST API for web dashboard
├── xplane-telemetry-webapi.js # Web API telemetry client (READ)
├── compatible-hud.lua        # FlyWithLua script (IN X-PLANE)
│
├── modules/
│   ├── instructor.js         # Flight instructor orchestrator
│   ├── hud-integration.js    # UDP client for HUD messages (WRITE)
│   ├── flight-phase-manager.js
│   ├── approach-callouts.js
│   ├── guidance-checks.js
│   ├── go-around-manager.js
│   ├── touchdown-analyzer.js
│   ├── atc-controller.js     # Scripted ATC communications
│   ├── voice-recognition.js  # Google Speech-to-Text
│   ├── failure-injector.js   # Injects X-Plane failures
│   └── weather-controller.js # X-Plane 12 weather control
│
├── scenarios/                # JSON scenario definitions
├── dashboard/                # Svelte web UI
├── tests/                    # Jest unit tests
└── data/                     # User progress, aircraft profiles
```

## Common Misconceptions

### "The system just uses the Web API"

**Wrong.** The Web API is READ-ONLY for telemetry. All aircraft control, positioning, HUD display, and failure injection use UDP protocol.

### "Scenarios are configured through a web interface"

**Partially correct.** The web dashboard displays and launches scenarios, but scenarios are defined in JSON files. The actual control happens via UDP to X-Plane.

### "FlyWithLua is just for the HUD overlay"

**Wrong.** FlyWithLua also:
- Queries apt.dat for runway coordinates
- Injects system failures
- Handles push-to-talk for voice recognition
- Sends restart signals to Node.js
- Triggers text-to-speech

### "You need the web dashboard to run scenarios"

**Wrong.** You can run scenarios directly:
```bash
node scenario-loader.js tys-runway-05r-short-final
```

The dashboard is convenient but optional.

## Technology Stack

| Component | Technology | Purpose |
|-----------|------------|---------|
| Backend | Node.js (pure, minimal deps) | Scenario loading, telemetry processing, guidance |
| In-Sim | FlyWithLua (Lua) | HUD, TTS, airport queries, failures |
| Frontend | Svelte + Vite | Web dashboard |
| Testing | Jest | Unit tests (no X-Plane needed) |
| AI Debrief | Google Gemini | Post-flight analysis |
| Voice | Google Speech-to-Text | Pilot radio calls |

## Related Documentation

- `CLAUDE.md` - Full development context (datarefs, module creation, etc.)
- `CODEBASE-OVERVIEW.md` - Detailed implementation reference
- `SCENARIOS.md` - JSON scenario schema and examples
- `HUD-README.md` - FlyWithLua HUD installation and config
- `ACS-CFI-STANDARDS.md` - FAA compliance details
