import * as dgram from 'dgram';
import { EventEmitter } from 'events';
import { redisService } from '../redis';
import {
  TelemetryData,
  createEmptyTelemetry,
  TelemetryCallback,
} from '../../types/telemetry';
import {
  XPlaneMessage,
  XPlaneRREFMessage,
  XPlanePRELMessage,
  ALL_DATAREFS,
  buildRREFRequest,
  parseRREF,
  parsePREL,
} from './types';

const XPLANE_UDP_PORT = 49000;
const XPLANE_HOST = '127.0.0.1';
const RREF_INTERVAL_MS = 1000;

interface XPlaneServerOptions {
  port?: number;
  host?: string;
  enableRREF?: boolean;
  rrefInterval?: number;
}

export class XPlaneServer extends EventEmitter {
  private socket: dgram.Socket | null = null;
  private server: dgram.Socket | null = null;
  private port: number;
  private host: string;
  private enableRREF: boolean;
  private rrefInterval: number | null = null;
  private telemetry: TelemetryData = createEmptyTelemetry();
  private lastUpdate: Date = new Date();
  private callbacks: Set<TelemetryCallback> = new Set();
  private running: boolean = false;
  private rrefIndex: Map<number, string> = new Map();

  constructor(options: XPlaneServerOptions = {}) {
    super();
    this.port = options.port || XPLANE_UDP_PORT;
    this.host = options.host || XPLANE_HOST;
    this.enableRREF = options.enableRREF !== false;
    this.rrefInterval = options.rrefInterval || RREF_INTERVAL_MS;

    ALL_DATAREFS.forEach(d => {
      this.rrefIndex.set(d.index, d.property);
    });
  }

  async start(): Promise<void> {
    if (this.running) {
      console.warn('[XPlaneServer] Already running');
      return;
    }

    this.server = dgram.createSocket('udp4');
    this.server.bind(this.port, this.host);

    this.server.on('listening', () => {
      const address = this.server!.address();
      console.log(`[XPlaneServer] Listening on ${address.address}:${address.port}`);
      this.running = true;

      if (this.enableRREF) {
        this.startRREFRequests();
      }
    });

    this.server.on('message', (msg, remote) => {
      this.handleMessage(msg, remote);
    });

    this.server.on('error', (err) => {
      console.error('[XPlaneServer] Socket error:', err);
      this.emit('error', err);
    });
  }

  private startRREFRequests(): void {
    if (!this.server || !this.running) return;

    const sendRREF = () => {
      if (!this.running) return;

      const request = buildRREFRequest(ALL_DATAREFS);
      this.sendToXPlane(request);

      if (this.rrefInterval) {
        setTimeout(sendRREF, this.rrefInterval);
      }
    };

    setTimeout(sendRREF, 100);
  }

  private handleMessage(msg: Buffer, remote: dgram.RemoteInfo): void {
    if (msg.length < 5) return;

    const label = msg.slice(0, 5).toString('ascii');

    if (label === 'RREF\x00') {
      this.handleRREF(msg);
    } else if (label === 'PREL\x00') {
      this.handlePREL(msg);
    } else {
      this.handlePacket(msg, label);
    }
  }

  private handleRREF(msg: Buffer): void {
    const rref = parseRREF(msg);
    if (!rref) return;

    const property = this.rrefIndex.get(rref.index);
    if (!property) return;

    this.updateProperty(property, rref.value);
  }

  private handlePREL(msg: Buffer): void {
    const prel = parsePREL(msg);
    if (!prel) return;

    this.telemetry.position.lat = prel.lat;
    this.telemetry.position.lon = prel.lon;
    this.telemetry.position.altMsl = prel.alt;
    this.telemetry.position.pitch = prel.pitch;
    this.telemetry.position.roll = prel.roll;
    this.telemetry.position.heading = prel.heading;

    this.publishTelemetry();
  }

  private handlePacket(msg: Buffer, label: string): void {
    switch (label) {
      case 'PACK1':
        this.parsePacket1(msg);
        break;
      case 'PACK2':
        this.parsePacket2(msg);
        break;
      case 'PACK3':
        this.parsePacket3(msg);
        break;
      case 'PACK4':
        this.parsePacket4(msg);
        break;
      case 'PACK5':
        this.parsePacket5(msg);
        break;
      case 'PACK7':
        this.parsePacket7(msg);
        break;
    }
  }

  private parsePacket1(msg: Buffer): void {
    if (msg.length < 41) return;

    this.telemetry.position.lat = msg.readDoubleLE(5);
    this.telemetry.position.lon = msg.readDoubleLE(13);
    this.telemetry.position.altMsl = msg.readDoubleLE(21);
    this.telemetry.position.pitch = msg.readFloatLE(29);
    this.telemetry.position.roll = msg.readFloatLE(33);
    this.telemetry.position.heading = msg.readFloatLE(37);

    this.publishTelemetry();
  }

  private parsePacket2(msg: Buffer): void {
    if (msg.length < 21) return;

    this.telemetry.speed.groundspeed = msg.readFloatLE(5);
    this.telemetry.speed.trueAirspeed = msg.readFloatLE(9);
    this.telemetry.speed.indicatedAirspeed = msg.readFloatLE(13);
    this.telemetry.speed.vvi = msg.readFloatLE(17);
  }

  private parsePacket3(msg: Buffer): void {
    if (msg.length < 33) return;

    this.telemetry.controls.throttle = msg.readFloatLE(5);
    this.telemetry.controls.elevatorTrim = msg.readFloatLE(9);
    this.telemetry.controls.rudder = msg.readFloatLE(13);
    this.telemetry.controls.flaps = msg.readFloatLE(17);
    this.telemetry.gear.gearDeflection = msg.readFloatLE(21);
    this.telemetry.controls.prop = msg.readFloatLE(25);
    this.telemetry.controls.mixture = msg.readFloatLE(29);
  }

  private parsePacket4(msg: Buffer): void {
    if (msg.length < 21) return;

    this.telemetry.controls.rpm = msg.readFloatLE(5);
    this.telemetry.controls.fuelFlow = msg.readFloatLE(9);
  }

  private parsePacket5(msg: Buffer): void {
    if (msg.length < 9) return;

    this.telemetry.gear.gearDeflection = msg.readFloatLE(5);
  }

  private parsePacket7(msg: Buffer): void {
    if (msg.length < 17) return;

    this.telemetry.environment.windSpeed = msg.readFloatLE(5);
    this.telemetry.environment.windDirection = msg.readFloatLE(9);
    this.telemetry.environment.temperature = msg.readFloatLE(13);
  }

  private updateProperty(property: string, value: number): void {
    const parts = property.split('.');
    let current: any = this.telemetry;

    for (let i = 0; i < parts.length - 1; i++) {
      if (current[parts[i]] === undefined) {
        current[parts[i]] = {};
      }
      current = current[parts[i]];
    }

    current[parts[parts.length - 1]] = value;
  }

  private publishTelemetry(): void {
    this.lastUpdate = new Date();
    this.telemetry.timestamp = this.lastUpdate;

    const data = JSON.stringify({
      type: 'telemetry',
      data: this.telemetry,
      timestamp: this.lastUpdate.toISOString(),
    });

    this.callbacks.forEach(cb => {
      try {
        cb(this.telemetry);
      } catch (err) {
        console.error('[XPlaneServer] Callback error:', err);
      }
    });

    redisService.publish('xplane:telemetry', data).catch(err => {
      console.warn('[XPlaneServer] Failed to publish telemetry:', err);
    });

    this.emit('telemetry', this.telemetry);
  }

  sendToXPlane(message: Buffer): void {
    if (!this.server || !this.running) return;

    this.server.send(message, 49000, 'localhost', (err) => {
      if (err) {
        console.warn('[XPlaneServer] Failed to send to X-Plane:', err);
      }
    });
  }

  onTelemetry(callback: TelemetryCallback): () => void {
    this.callbacks.add(callback);
    return () => this.callbacks.delete(callback);
  }

  getTelemetry(): TelemetryData {
    return { ...this.telemetry };
  }

  isConnected(): boolean {
    const timeSinceUpdate = Date.now() - this.lastUpdate.getTime();
    return timeSinceUpdate < 5000;
  }

  async stop(): Promise<void> {
    this.running = false;
    this.callbacks.clear();

    if (this.rrefInterval) {
      this.rrefInterval = null;
    }

    if (this.server) {
      this.server.close();
      this.server = null;
    }
  }
}

export const xplaneServer = new XPlaneServer();
