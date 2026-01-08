// Authentication routes

import { FastifyInstance } from 'fastify';
import { getAuthProvider, validatePassword } from '../auth';

export async function authRoutes(app: FastifyInstance) {
  const auth = getAuthProvider();

  // Login
  app.post('/api/auth/login', async (request, reply) => {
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

  // Register
  app.post('/api/auth/register', async (request, reply) => {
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

  // Refresh token
  app.post('/api/auth/refresh', async (request, reply) => {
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

  // Get current user
  app.get('/api/auth/me', {
    onRequest: [app.authenticate]
  }, async (request, reply) => {
    return { user: request.user };
  });

  // Logout
  app.post('/api/auth/logout', async (request, reply) => {
    const { refreshToken } = request.body as { refreshToken?: string };

    if (refreshToken) {
      await auth.logout(refreshToken);
    }

    return { success: true, message: 'Logged out successfully' };
  });
}
