// Authentication routes

import { FastifyInstance } from 'fastify';
import { Type } from '@sinclair/typebox';
import { getAuthProvider, validatePassword } from '../auth';

const LoginBodySchema = Type.Object({
  email: Type.String({ format: 'email' }),
  password: Type.String()
});

const LoginResponseSchema = Type.Object({
  success: Type.Boolean(),
  user: Type.Object({
    id: Type.String(),
    email: Type.String(),
    displayName: Type.String()
  }),
  accessToken: Type.String(),
  refreshToken: Type.String(),
  expiresIn: Type.Number()
});

const RegisterBodySchema = Type.Object({
  email: Type.String({ format: 'email' }),
  password: Type.String({ minLength: 8 }),
  displayName: Type.String({ minLength: 1 })
});

const RefreshBodySchema = Type.Object({
  refreshToken: Type.String()
});

const RefreshResponseSchema = Type.Object({
  success: Type.Boolean(),
  accessToken: Type.String(),
  refreshToken: Type.String(),
  expiresIn: Type.Number()
});

const MeResponseSchema = Type.Object({
  user: Type.Object({
    id: Type.String(),
    email: Type.String(),
    displayName: Type.String(),
    provider: Type.String()
  })
});

const LogoutBodySchema = Type.Object({
  refreshToken: Type.Optional(Type.String())
});

const LogoutResponseSchema = Type.Object({
  success: Type.Boolean(),
  message: Type.String()
});

const ErrorResponseSchema = Type.Object({
  error: Type.String()
});

export async function authRoutes(app: FastifyInstance) {
  const auth = getAuthProvider();

  app.post('/api/auth/login', {
    schema: {
      description: 'User login endpoint',
      tags: ['Authentication'],
      body: LoginBodySchema,
      response: {
        200: LoginResponseSchema,
        400: ErrorResponseSchema,
        401: ErrorResponseSchema
      }
    }
  }, async (request, reply) => {
    const { email, password } = request.body as { email: string; password: string };

    if (!email || !password) {
      return reply.status(400).send({ error: 'Email and password are required' });
    }

    try {
      const result = await auth.login(email, password);
      return {
        success: true,
        user: result.user,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        expiresIn: result.expiresIn
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Login failed';
      return reply.status(401).send({ error: message });
    }
  });

  app.post('/api/auth/register', {
    schema: {
      description: 'User registration endpoint',
      tags: ['Authentication'],
      body: RegisterBodySchema,
      response: {
        200: LoginResponseSchema,
        400: ErrorResponseSchema
      }
    }
  }, async (request, reply) => {
    const { email, password, displayName } = request.body as {
      email: string;
      password: string;
      displayName: string;
    };

    if (!email || !password || !displayName) {
      return reply.status(400).send({
        error: 'Email, password, and display name are required'
      });
    }

    // Validate password strength
    const passwordCheck = validatePassword(password);
    if (!passwordCheck.valid) {
      return reply.status(400).send({
        error: 'Password does not meet requirements',
        details: passwordCheck.errors
      });
    }

    try {
      const result = await auth.register(email, password, displayName);
      return {
        success: true,
        user: result.user,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        expiresIn: result.expiresIn
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Registration failed';
      return reply.status(400).send({ error: message });
    }
  });

  app.post('/api/auth/refresh', {
    schema: {
      description: 'Refresh access token',
      tags: ['Authentication'],
      body: RefreshBodySchema,
      response: {
        200: RefreshResponseSchema,
        400: ErrorResponseSchema,
        401: ErrorResponseSchema
      }
    }
  }, async (request, reply) => {
    const { refreshToken } = request.body as { refreshToken: string };

    if (!refreshToken) {
      return reply.status(400).send({ error: 'Refresh token is required' });
    }

    try {
      const result = await auth.refresh(refreshToken);
      return {
        success: true,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        expiresIn: result.expiresIn
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Token refresh failed';
      return reply.status(401).send({ error: message });
    }
  });

  app.get('/api/auth/me', {
    schema: {
      description: 'Get current authenticated user',
      tags: ['Authentication'],
      security: [{ bearerAuth: [] }],
      response: {
        200: MeResponseSchema
      }
    }
  }, async (request, reply) => {
    return { user: request.user };
  });

  app.post('/api/auth/logout', {
    schema: {
      description: 'User logout endpoint',
      tags: ['Authentication'],
      body: LogoutBodySchema,
      response: {
        200: LogoutResponseSchema
      }
    }
  }, async (request, reply) => {
    const { refreshToken } = request.body as { refreshToken?: string };

    if (refreshToken) {
      await auth.logout(refreshToken);
    }

    return { success: true, message: 'Logged out successfully' };
  });
}
