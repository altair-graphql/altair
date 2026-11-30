import { describe, expect, it, vi } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from '../auth.service';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy', () => {
  const user = { id: 'user-id' };
  const authService = {
    validateUser: vi.fn().mockResolvedValue(user),
  } as unknown as AuthService;
  const configService = {
    getOrThrow: vi.fn().mockReturnValue('access-secret'),
  } as unknown as ConfigService;
  const strategy = new JwtStrategy(authService, configService);

  it('rejects tokens with a purpose claim', async () => {
    await expect(
      strategy.validate({
        userId: user.id,
        purpose: 'email-verification',
        iat: 1,
        exp: 2,
      })
    ).rejects.toThrow(UnauthorizedException);

    expect(authService.validateUser).not.toHaveBeenCalled();
  });

  it('validates access tokens without a purpose claim', async () => {
    await expect(
      strategy.validate({
        userId: user.id,
        iat: 1,
        exp: 2,
      })
    ).resolves.toBe(user);
  });
});
