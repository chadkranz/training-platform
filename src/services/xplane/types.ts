export interface XPlaneMessage {
  type: 'RREF' | 'PREL' | 'UNKNOWN';
  timestamp: Date;
  data: Record<string, number>;
}

export interface XPlaneRREFMessage {
  type: 'RREF';
  index: number;
  value: number;
  dataref: string;
}

export interface XPlanePRELMessage {
  type: 'PREL';
  index: number;
  lat: number;
  lon: number;
  alt: number;
  pitch: number;
  roll: number;
  heading: number;
}

export interface XPlanePacket {
  label: string;
  data: number[];
}

export const XPLANE_PACKET_LABELS = {
  POSITION: 'PACKET1',
  SPEEDS: 'PACKET2',
  CONTROLS: 'PACKET3',
  ENGINE: 'PACKET4',
  GEAR: 'PACKET5',
  ENVIRONMENT: 'PACKET7',
} as const;

export function parseXPlanePacket(buffer: Buffer): XPlanePacket | null {
  if (buffer.length < 5) return null;

  const label = buffer.slice(0, 5).toString('ascii');
  const data: number[] = [];

  for (let i = 5; i < buffer.length; i += 4) {
    if (i + 4 <= buffer.length) {
      const value = buffer.readFloatLE(i);
      if (!isNaN(value)) {
        data.push(value);
      }
    }
  }

  return { label, data };
}

export function parseRREF(buffer: Buffer): XPlaneRREFMessage | null {
  if (buffer.length < 12) return null;

  const index = buffer.readInt32BE(1);
  const value = buffer.readFloatLE(5);
  const dataref = buffer.slice(9, buffer.length - 1).toString('ascii');

  return {
    type: 'RREF',
    index,
    value,
    dataref,
  };
}

export function parsePREL(buffer: Buffer): XPlanePRELMessage | null {
  if (buffer.length < 41) return null;

  const index = buffer.readInt32BE(1);
  const lat = buffer.readDoubleLE(5);
  const lon = buffer.readDoubleLE(13);
  const alt = buffer.readDoubleLE(21);
  const pitch = buffer.readFloatLE(29);
  const roll = buffer.readFloatLE(33);
  const heading = buffer.readFloatLE(37);

  return {
    type: 'PREL',
    index,
    lat,
    lon,
    alt,
    pitch,
    roll,
    heading,
  };
}

export interface DatarefMapping {
  index: number;
  dataref: string;
  property: string;
}

export function createDatarefMapping(
  baseIndex: number,
  datarefs: Record<string, string>
): DatarefMapping[] {
  return Object.entries(datarefs).map(([dataref, property], offset) => ({
    index: baseIndex + offset,
    dataref,
    property,
  }));
}

export const POSITION_DATAREFS = createDatarefMapping(0, {
  'sim/flightmodel/position/latitude': 'lat',
  'sim/flightmodel/position/longitude': 'lon',
  'sim/flightmodel/position/elevation': 'altMsl',
  'sim/flightmodel/position/phi': 'roll',
  'sim/flightmodel/position/theta': 'pitch',
  'sim/flightmodel/position/psi': 'heading',
});

export const SPEED_DATAREFS = createDatarefMapping(100, {
  'sim/flightmodel/position/groundspeed': 'groundspeed',
  'sim/flightmodel/position/true_airspeed': 'trueAirspeed',
  'sim/cockpit2/gauges/indicators/airspeed_kts_pilot': 'indicatedAirspeed',
  'sim/flightmodel/position/vh_ind': 'vvi',
});

export const CONTROL_DATAREFS = createDatarefMapping(200, {
  'sim/cockpit2/controls/throttle_ratio_all': 'throttle',
  'sim/cockpit2/controls/flap_handle_deploy_ratio': 'flaps',
  'sim/cockpit2/controls/elevator_trim_pct': 'elevatorTrim',
  'sim/cockpit2/controls/rudder_pedal': 'rudder',
  'sim/cockpit2/engine/ENGN_propmode': 'prop',
  'sim/cockpit2/engine/ENGN_mixture': 'mixture',
  'sim/cockpit2/engine/indicators/prop_speed_hg_is1': 'rpm',
  'sim/cockpit2/indicators/fuel_flow_is1_gph': 'fuelFlow',
});

export const GEAR_DATAREFS = createDatarefMapping(300, {
  'sim/cockpit2/systems/landing_gear_ratio': 'gearDeflection',
});

export const ENVIRONMENT_DATAREFS = createDatarefMapping(400, {
  'sim/weather/wind_speed_kt[0]': 'windSpeed',
  'sim/weather/wind_direction_degt[0]': 'windDirection',
  'sim/weather/temperature_ambient_c': 'temperature',
});

export const ALL_DATAREFS = [
  ...POSITION_DATAREFS,
  ...SPEED_DATAREFS,
  ...CONTROL_DATAREFS,
  ...GEAR_DATAREFS,
  ...ENVIRONMENT_DATAREFS,
];

export function buildRREFRequest(datarefs: DatarefMapping[]): Buffer {
  const parts = ['RREF', '\n'];
  datarefs.forEach(d => {
    parts.push(d.index.toString());
    parts.push(',');
    parts.push(d.dataref);
    parts.push(',0\n');
  });
  return Buffer.from(parts.join(''));
}
