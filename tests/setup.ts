// Jest test setup

import { PrismaClient } from '@prisma/client';

// Global test utilities
export const prisma = new PrismaClient();

// Helper to create mock request/response
export function createMockRequest(options: {
  method?: string;
  url?: string;
  body?: Record<string, unknown>;
  headers?: Record<string, string>;
} = {}) {
  return {
    method: options.method || 'GET',
    url: options.url || '/',
    body: options.body || {},
    headers: options.headers || {},
    query: {}
  };
}

// Helper to create mock Fastify instance
export function createMockFastify() {
  return {
    prisma,
    decorate: jest.fn(),
    register: jest.fn(),
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
    patch: jest.fn(),
    setErrorHandler: jest.fn(),
    setNotFoundHandler: jest.fn(),
    listen: jest.fn(),
    log: {
      info: jest.fn(),
      error: jest.fn(),
      debug: jest.fn(),
      warn: jest.fn()
    }
  };
}

// Clean up after all tests
afterAll(async () => {
  await prisma.$disconnect();
});
