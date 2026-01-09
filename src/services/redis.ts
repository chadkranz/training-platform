import Redis from 'ioredis';
import { EventEmitter } from 'events';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

interface MockRedisConfig {
  maxMessages?: number;
}

class MockRedis extends EventEmitter {
  private data: Map<string, string> = new Map();
  private channels: Map<string, Set<(message: string) => void>> = new Map();
  private subscribers: Set<string> = new Set();
  private maxMessages: number;

  constructor(config: MockRedisConfig = {}) {
    super();
    this.maxMessages = config.maxMessages || 10000;
  }

  async get(key: string): Promise<string | null> {
    return this.data.get(key) || null;
  }

  async set(key: string, value: string): Promise<'OK'> {
    this.data.set(key, value);
    if (this.data.size > this.maxMessages) {
      const firstKey = this.data.keys().next().value;
      this.data.delete(firstKey);
    }
    return 'OK';
  }

  async hset(key: string, field: string, value: string): Promise<number> {
    const hashKey = `${key}:${field}`;
    this.data.set(hashKey, value);
    return 1;
  }

  async hget(key: string, field: string): Promise<string | null> {
    return this.data.get(`${key}:${field}`) || null;
  }

  async hgetall(key: string): Promise<Record<string, string>> {
    const result: Record<string, string> = {};
    for (const [k, v] of this.data.entries()) {
      if (k.startsWith(`${key}:`)) {
        result[k.slice(key.length + 1)] = v;
      }
    }
    return result;
  }

  async lpush(key: string, ...values: string[]): Promise<number> {
    const listKey = `list:${key}`;
    const existing = this.data.get(listKey);
    const list = existing ? JSON.parse(existing) : [];
    list.unshift(...values);
    this.data.set(listKey, JSON.stringify(list));
    return list.length;
  }

  async lrange(key: string, start: number, stop: number): Promise<string[]> {
    const listKey = `list:${key}`;
    const existing = this.data.get(listKey);
    if (!existing) return [];
    const list: string[] = JSON.parse(existing);
    const end = stop === -1 ? list.length : stop + 1;
    return list.slice(start, end);
  }

  async publish(channel: string, message: string): Promise<number> {
    const callbacks = this.channels.get(channel);
    if (callbacks) {
      callbacks.forEach(cb => cb(message));
    }
    return 1;
  }

  subscribe(channel: string, callback: (message: string) => void): Promise<void> {
    if (!this.channels.has(channel)) {
      this.channels.set(channel, new Set());
    }
    this.channels.get(channel)!.add(callback);
    this.subscribers.add(channel);
    return Promise.resolve();
  }

  unsubscribe(channel: string): Promise<void> {
    this.channels.delete(channel);
    this.subscribers.delete(channel);
    return Promise.resolve();
  }

  async expire(key: string, seconds: number): Promise<number> {
    return 1;
  }

  async del(key: string): Promise<number> {
    let count = 0;
    const keysToDelete: string[] = [];
    for (const k of this.data.keys()) {
      if (k === key || k.startsWith(`${key}:`) || k.startsWith(`list:${key}`)) {
        keysToDelete.push(k);
      }
    }
    for (const k of keysToDelete) {
      this.data.delete(k);
      count++;
    }
    return count;
  }

  async ping(): Promise<string> {
    return 'PONG';
  }

  disconnect(): void {
    this.channels.clear();
    this.data.clear();
  }

  isConnected(): boolean {
    return true;
  }
}

class RedisService extends EventEmitter {
  private client: Redis | MockRedis;
  private useMock: boolean = false;

  constructor() {
    super();
    this.client = this.createClient();
  }

  private createClient(): Redis | MockRedis {
    if (process.env.USE_MOCK_REDIS === 'true') {
      console.log('[Redis] Using in-memory mock store');
      this.useMock = true;
      return new MockRedis({ maxMessages: 10000 });
    }

    try {
      const client = new Redis(REDIS_URL, {
        maxRetriesPerRequest: 3,
        retryDelayOnFailover: 100,
        lazyConnect: true,
      });

      client.on('error', (err) => {
        console.warn('[Redis] Connection error, falling back to mock:', err.message);
        this.useMock = true;
        this.client = new MockRedis({ maxMessages: 10000 });
        this.emit('connected');
      });

      client.on('connect', () => {
        console.log('[Redis] Connected to Redis');
        this.emit('connected');
      });

      return client;
    } catch (error) {
      console.warn('[Redis] Failed to create Redis client, using mock');
      this.useMock = true;
      return new MockRedis({ maxMessages: 10000 });
    }
  }

  async connect(): Promise<void> {
    if (!this.useMock) {
      await (this.client as Redis).connect();
    }
  }

  async get(key: string): Promise<string | null> {
    return this.client.get(key);
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    await this.client.set(key, value);
    if (ttlSeconds) {
      await this.client.expire(key, ttlSeconds);
    }
  }

  async hset(key: string, field: string, value: string): Promise<void> {
    await this.client.hset(key, field, value);
  }

  async hget(key: string, field: string): Promise<string | null> {
    return this.client.hget(key, field);
  }

  async hgetall(key: string): Promise<Record<string, string>> {
    return this.client.hgetall(key);
  }

  async lpush(key: string, ...values: string[]): Promise<number> {
    return this.client.lpush(key, ...values);
  }

  async lrange(key: string, start: number, stop: number): Promise<string[]> {
    return this.client.lrange(key, start, stop);
  }

  async publish(channel: string, message: string): Promise<void> {
    await this.client.publish(channel, message);
  }

  async subscribe(channel: string, callback: (message: string) => void): Promise<void> {
    await this.client.subscribe(channel);
    this.client.on('message', (ch: string, message: string) => {
      if (ch === channel) {
        callback(message);
      }
    });
  }

  async unsubscribe(channel: string): Promise<void> {
    await this.client.unsubscribe(channel);
  }

  async expire(key: string, seconds: number): Promise<void> {
    await this.client.expire(key, seconds);
  }

  async del(key: string): Promise<void> {
    await this.client.del(key);
  }

  async ping(): Promise<boolean> {
    try {
      const result = await this.client.ping();
      return result === 'PONG';
    } catch {
      return false;
    }
  }

  disconnect(): void {
    this.client.disconnect();
  }

  isUsingMock(): boolean {
    return this.useMock;
  }
}

export const redisService = new RedisService();
export { MockRedis };
export type { MockRedis };
