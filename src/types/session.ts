export type SessionType = 'SCENARIO' | 'FREEFLY' | 'TRAINING';

export type SessionStatus = 'IN_PROGRESS' | 'COMPLETED' | 'ABORTED';

export type FlightPhase = 
  | 'TAXI'
  | 'TAKEOFF'
  | 'INITIAL_CLIMB'
  | 'CLIMB'
  | 'CRUISE'
  | 'DESCENT'
  | 'INITIAL_APPROACH'
  | 'FINAL_APPROACH'
  | 'LANDING'
  | 'ROLLOUT';

export type ManeuverCategory = 
  | 'TAKEOFF'
  | 'CLIMB'
  | 'CRUISE'
  | 'DESCENT'
  | 'LANDING'
  | 'EMERGENCY';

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
  status: SessionStatus;
  hasTelemetry: boolean;
  sampleCount: number;
  createdAt: Date;
}

export interface SessionConditions {
  weather?: {
    windSpeed: number;
    windDirection: number;
    visibility: number;
    cloudBase?: number;
    temperature: number;
  };
  timeOfDay?: 'day' | 'night' | 'dawn' | 'dusk';
}

export interface SessionResult {
  overallScore?: number;
  grade?: 'excellent' | 'proficient' | 'marginal' | 'unsatisfactory';
  violations: SessionViolation[];
  statistics: SessionStatistics;
}

export interface SessionViolation {
  type: string;
  severity: 'warning' | 'violation';
  message: string;
  timestamp?: Date;
}

export interface SessionStatistics {
  touchDownPoint?: {
    lateral: number;
    longitudinal: number;
  };
  glideSlopeDeviation?: number;
  speedDeviation?: number;
  headingDeviation?: number;
  maxVerticalSpeed?: number;
  maxG?: number;
}

export interface Maneuver {
  id: string;
  sessionId: string;
  maneuverId: string;
  maneuverName: string;
  category: ManeuverCategory;
  startTime: Date;
  endTime?: Date;
  duration?: number;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  quality?: {
    score: number;
    grade: string;
    criteria: ManeuverCriterion[];
  };
  metrics?: Record<string, number>;
}

export interface ManeuverCriterion {
  name: string;
  score: number;
  maxScore: number;
  passed: boolean;
  details?: string;
}

export interface ScenarioDefinition {
  id: string;
  name: string;
  category: string;
  description?: string;
  aircraft: string;
  airport: string;
  runway: string;
  approachType: 'straight-in' | 'traffic-pattern' | 'circling';
  phases: ScenarioPhase[];
  thresholds: ScoringThresholds;
  instructions: string[];
}

export interface ScenarioPhase {
  id: string;
  name: string;
  order: number;
  conditions: PhaseConditions;
  checkpoints: Checkpoint[];
  guidance?: PhaseGuidance;
}

export interface PhaseConditions {
  startAltitude?: number;
  endAltitude?: number;
  startDistance?: number;
  endDistance?: number;
  startHeading?: number;
  endHeading?: number;
}

export interface Checkpoint {
  id: string;
  name: string;
  required: boolean;
  tolerance: CheckpointTolerance;
}

export interface CheckpointTolerance {
  altitude?: { min: number; max: number };
  distance?: { min: number; max: number };
  heading?: { min: number; max: number };
  speed?: { min: number; max: number };
  time?: { min: number; max: number };
}

export interface PhaseGuidance {
  altitudeCallouts?: number[];
  speedWarnings?: { type: 'high' | 'low'; threshold: number };
  centerlineGuidance?: boolean;
  glideSlopeGuidance?: boolean;
}

export interface ScoringThresholds {
  touchDownZone: { min: number; max: number };
  touchDownLateral: { min: number; max: number };
  approachSpeed: { nominal: number; tolerance: number };
  glideSlope: { nominal: number; tolerance: number };
  verticalSpeed: { maxLanding: number };
}

export interface ScenarioProgress {
  id: string;
  scenarioId: string;
  userId?: string;
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';
  attempts: number;
  bestScore?: number;
  lastScore?: number;
  firstAttemptAt?: Date;
  completedAt?: Date;
}

export interface UserStatistics {
  totalSessions: number;
  totalFlightTime: number;
  totalLandings: number;
  averageScore: number;
  bestScore: number;
  scenariosCompleted: number;
  violations: number;
}
