export const XPLANE_UDP_PORT = 49000;
export const XPLANE_UDP_HOST = '0.0.0.0';

export const DATAREFS = {
  position: {
    'sim/flightmodel/position/latitude': 'lat',
    'sim/flightmodel/position/longitude': 'lon',
    'sim/flightmodel/position/elevation': 'altMsl',
    'sim/flightmodel/position/phi': 'roll',
    'sim/flightmodel/position/theta': 'pitch',
    'sim/flightmodel/position/psi': 'heading',
  },
  speed: {
    'sim/flightmodel/position/groundspeed': 'groundspeed',
    'sim/flightmodel/position/true_airspeed': 'trueAirspeed',
    'sim/cockpit2/gauges/indicators/airspeed_kts_pilot': 'indicatedAirspeed',
    'sim/flightmodel/position/vh_ind': 'vvi',
  },
  controls: {
    'sim/cockpit2/controls/throttle_ratio_all': 'throttle',
    'sim/cockpit2/controls/flap_handle_deploy_ratio': 'flaps',
    'sim/cockpit2/controls/elevator_trim_pct': 'elevatorTrim',
    'sim/cockpit2/controls/rudder_pedal': 'rudder',
    'sim/cockpit2/engine/ENGN_propmode': 'prop',
    'sim/cockpit2/engine/ENGN_mixture': 'mixture',
    'sim/cockpit2/engine/indicators/prop_speed_hg_is1': 'rpm',
    'sim/cockpit2/indicators/fuel_flow_is1_gph': 'fuelFlow',
  },
  gear: {
    'sim/cockpit2/systems/landing_gear_ratio': 'gearDeflection',
  },
  environment: {
    'sim/weather/wind_speed_kt[0]': 'windSpeed',
    'sim/weather/wind_direction_degt[0]': 'windDirection',
    'sim/weather/temperature_ambient_c': 'temperature',
  },
} as const;

export type DatarefKey = keyof typeof DATAREFS;
export type DatarefValue<K extends DatarefKey> = typeof DATAREFS[K][keyof typeof DATAREFS[K]];

export interface TelemetryData {
  timestamp: Date;
  position: {
    lat: number;
    lon: number;
    altMsl: number;
    altAgl: number;
    roll: number;
    pitch: number;
    heading: number;
  };
  speed: {
    groundspeed: number;
    trueAirspeed: number;
    indicatedAirspeed: number;
    vvi: number;
  };
  controls: {
    throttle: number;
    flaps: number;
    elevatorTrim: number;
    rudder: number;
    prop: number;
    mixture: number;
    rpm: number;
    fuelFlow: number;
  };
  gear: {
    gearDeflection: number;
  };
  environment: {
    windSpeed: number;
    windDirection: number;
    temperature: number;
  };
}

export function createEmptyTelemetry(): TelemetryData {
  return {
    timestamp: new Date(),
    position: {
      lat: 0,
      lon: 0,
      altMsl: 0,
      altAgl: 0,
      roll: 0,
      pitch: 0,
      heading: 0,
    },
    speed: {
      groundspeed: 0,
      trueAirspeed: 0,
      indicatedAirspeed: 0,
      vvi: 0,
    },
    controls: {
      throttle: 0,
      flaps: 0,
      elevatorTrim: 0,
      rudder: 0,
      prop: 0,
      mixture: 0,
      rpm: 0,
      fuelFlow: 0,
    },
    gear: {
      gearDeflection: 0,
    },
    environment: {
      windSpeed: 0,
      windDirection: 0,
      temperature: 0,
    },
  };
}

export interface TelemetrySample {
  id: string;
  sessionId: string;
  timestamp: Date;
  sampleIndex: number;
  data: TelemetryData;
}

export type TelemetryCallback = (data: TelemetryData) => void;
