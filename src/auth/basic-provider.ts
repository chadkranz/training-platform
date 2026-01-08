// Basic authentication provider (demo mode)
// Uses bcrypt for password hashing and JWT for tokens

import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { AuthProvider, AuthResult, User } from './types';

const prisma = new PrismaClient();

const JWT_SECRET = process.env.JWT_SECRET || 'default-secret-change-in-production';
const ACCESS_TOKEN_EXPIRY = '15m';
const REFRESH_TOKEN_EXPIRY = '7d';

export class BasicAuthProvider implements AuthProvider {
  async login(email: string, password: string): Promise<AuthResult> {
    const user = await prisma.user.findUnique({
      where: { email }
    });

    if (!user || user.provider !== 'basic') {
      throw new Error('Invalid credentials');
    }

    if (!user.passwordHash) {
      throw new Error('Invalid credentials');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new Error('Invalid credentials');
    }

    return this.createAuthResult(user);
  }

  async register(email: string, password: string, displayName: string): Promise<AuthResult> {
    // Check if user exists
    const existing = await prisma.user.findUnique({
      where: { email }
    });

    if (existing) {
      throw new Error('User already exists with this email');
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        displayName,
        provider: 'basic'
      }
    });

    return this.createAuthResult(user);
  }

  async refresh(refreshToken: string): Promise<AuthResult> {
    // Check if refresh token is valid
    const session = await prisma.session.findFirst({
      where: {
        token: refreshToken,
        userId: { not: null }
      }
    });

    if (!session) {
      throw new Error('Invalid refresh token');
    }

    if (new Date(session.expiresAt) < new Date()) {
      // Clean up expired session
      await prisma.session.deleteMany({
        where: { token: refreshToken }
      });
      throw new Error('Refresh token expired');
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId! }
    });

    if (!user) {
      throw new Error('User not found');
    }

    // Delete old session
    await prisma.session.delete({
      where: { id: session.id }
    });

    return this.createAuthResult(user);
  }

  async validateToken(accessToken: string): Promise<User | null> {
    try {
      const decoded = jwt.verify(accessToken, JWT_SECRET) as { sub: string };
      const user = await prisma.user.findUnique({
        where: { id: decoded.sub }
      });
      return user ? this.toUser(user) : null;
    } catch {
      return null;
    }
  }

  async logout(refreshToken: string): Promise<void> {
    await prisma.session.deleteMany({
      where: { token: refreshToken }
    });
  }

  private async createAuthResult(user: any): Promise<AuthResult> {
    const accessToken = jwt.sign(
      { sub: user.id },
      JWT_SECRET,
      { expiresIn: ACCESS_TOKEN_EXPIRY }
    );

    const newRefreshToken = jwt.sign(
      { sub: user.id, type: 'refresh' },
      JWT_SECRET,
      { expiresIn: REFRESH_TOKEN_EXPIRY }
    );

    // Store refresh token in sessions table
    await prisma.session.create({
      data: {
        userId: user.id,
        token: newRefreshToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      }
    });

    // Update last login
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLogin: new Date() }
    });

    return {
      user: this.toUser(user),
      accessToken,
      refreshToken: newRefreshToken,
      expiresIn: this.parseExpiry(ACCESS_TOKEN_EXPIRY)
    };
  }

  private parseExpiry(expiry: string): number {
    const match = expiry.match(/^(\d+)([smhd])$/);
    if (!match) return 900;

    const value = parseInt(match[1], 10);
    const unit = match[2];

    switch (unit) {
      case 's': return value;
      case 'm': return value * 60;
      case 'h': return value * 60 * 60;
      case 'd': return value * 24 * 60 * 60;
      default: return 900;
    }
  }

  private toUser(row: any): User {
    return {
      id: row.id,
      email: row.email,
      displayName: row.displayName || undefined,
      provider: row.provider,
      externalId: row.externalId || undefined,
      createdAt: row.createdAt,
      lastLogin: row.lastLogin || undefined
    };
  }
}
