// TypeScript type definitions for Stratum Training Platform

// User types
export interface User {
  id: string;
  email: string;
  displayName?: string;
  provider: 'basic' | 'entra';
  externalId?: string;
  createdAt: Date;
  lastLogin?: Date;
}

export interface UserProfile {
  userId: string;
  defaultAircraft?: string;
  preferredAirport?: string;
  trainingGoals?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

// Session types
export type SessionType = 'SCENARIO' | 'FREEFLY' | 'TRAINING';

export interface Session {
  id: string;
  userId?: string;
  sessionType: SessionType;
  scenarioId?: string;
  startTime: Date;
  endTime?: Date;
  duration?: number;
  aircraft?: string;
  airport?: string;
  runway?: string;
  conditions?: SessionConditions;
  userInfo?: UserInfo;
  result?: SessionResult;
  metrics?: SessionMetrics;
  hasTelemetry: boolean;
  sampleCount: number;
  createdAt: Date;
}

export interface SessionConditions {
  dayNight: 'day' | 'night';
  weather: 'vfr' | 'ifr' | 'marginal';
  wind?: WindConditions;
}

export interface WindConditions {
  speed: number;
  direction: number;
  crosswind: number;
  headwind: number;
}

export interface UserInfo {
  firstName?: string;
  lastName?: string;
  companyName?: string;
}

export interface SessionResult {
  outcome: 'success' | 'go-around' | 'crash' | 'incomplete';
  score?: number;
  acsCompliant?: boolean;
  debriefing?: string;
}

export interface SessionMetrics {
  touchdownSpeed?: number;
  touchdownPitch?: number;
  centerlineDeviation?: number;
  verticalSpeed?: number;
  gForce?: number;
  [key: string]: unknown;
}

// Maneuver types
export interface Maneuver {
  id: string;
  sessionId: string;
  maneuverId: string;
  maneuverName: string;
  category: string;
  startTime: Date;
  endTime?: Date;
  duration?: number;
  quality?: ManeuverQuality;
  metrics?: ManeuverMetrics;
}

export interface ManeuverQuality {
  overallScore: number;
  criteria?: Record<string, unknown>;
}

export interface ManeuverMetrics {
  acs?: {
    compliance: boolean;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

// Telemetry types
export interface TelemetrySample {
  id: string;
  sessionId: string;
  timestamp: Date;
  latitude: number;
  longitude: number;
  altitudeMsl: number;
  altitudeAgl: number;
  groundspeed: number;
  vvi: number;
  trueAirspeed?: number;
  indicatedAirspeed?: number;
  pitch: number;
  roll: number;
  heading: number;
  throttle: number;
  flaps: number;
  elevatorTrim: number;
  rudder?: number;
  rpm: number;
  mixture: number;
  prop: number;
  fuelFlow?: number;
  gearDeflection?: number[];
  windSpeed?: number;
  windDirection?: number;
  visibility?: number;
  sampleIndex: number;
}

// Scenario types
export interface Scenario {
  id: string;
  name: string;
  category: string;
  description?: string;
  content: ScenarioContent;
  version: number;
  author?: string;
  thumbnail?: string;
  isPublished: boolean;
  isPremium: boolean;
  price?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ScenarioContent {
  aircraft: string;
  airport: string;
  runway: string;
  initialPosition: Position3D;
  parameters: ScenarioParameters;
}

export interface Position3D {
  latitude: number;
  longitude: number;
  altitude: number;
  heading: number;
}

export interface ScenarioParameters {
  targetAirspeed: number;
  targetAltitude: number;
  glideslope?: number;
}

// Aircraft profile types
export interface AircraftProfile {
  id: string;
  aircraftType: string;
  displayName?: string;
  vSpeeds?: VSpeeds;
  flapPositions?: FlapPosition[];
  approachSpeeds?: ApproachSpeeds;
  weights?: AircraftWeights;
  performance?: AircraftPerformance;
}

export interface VSpeeds {
  takeoff: { Vs: number; Vx: number; Vy: number; Vr: number };
  approach: { Vref: number; Vapp: number; Va: number };
}

export interface FlapPosition {
  position: number;
  speed: number;
}

export interface ApproachSpeeds {
  final: number;
  shortFinal: number;
  goAround: number;
}

export interface AircraftWeights {
  empty: number;
  maxTakeoff: number;
  usefulLoad: number;
}

export interface AircraftPerformance {
  cruiseSpeed: number;
  cruiseAltitude: number;
  range: number;
}

// Authentication types
export interface AuthResult {
  user: User;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface TokenPayload {
  sub: string;
  type: 'access' | 'refresh';
  iat?: number;
  exp?: number;
}

// API response types
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

// Dashboard types
export interface DashboardStats {
  totalSessions: number;
  totalFlightTime: number;
  totalManeuvers: number;
  averageScore?: number;
  acsPassRate?: number;
  recentSessions: Session[];
  scenarioProgress: Record<string, ScenarioProgress>;
}

export interface ScenarioProgress {
  scenarioId: string;
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
  attempts: number;
  bestScore?: number;
  lastScore?: number;
  completedAt?: Date;
}
