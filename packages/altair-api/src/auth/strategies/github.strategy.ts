import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { IdentityProvider, User } from '@altairgraphql/db';
import { Request } from 'express';
import { Profile, Strategy } from 'passport-github2';
import { AuthService } from '../auth.service';
import { UserService } from '../user/user.service';
import { Config } from 'src/common/config';

@Injectable()
export class GitHubStrategy extends PassportStrategy(Strategy, 'github') {
  private readonly logger = new Logger(GitHubStrategy.name);

  constructor(
    private readonly userService: UserService,
    private readonly authService: AuthService,
    readonly configService: ConfigService<Config>
  ) {
    const useMock = process.env.NODE_ENV !== 'production';
    const mockOrigin =
      process.env.MOCKATOO_URL || 'https://app.mockatoo.globalunderdog.com';
    super({
      clientID: configService.getOrThrow('GITHUB_OAUTH_CLIENT_ID', { infer: true }),
      clientSecret: configService.getOrThrow('GITHUB_OAUTH_CLIENT_SECRET', {
        infer: true,
      }),
      callbackURL: '/auth/github/callback',
      scope: ['user:email'],
      ...(useMock && {
        authorizationURL: `${mockOrigin}/github/login/oauth/authorize`,
        tokenURL: `${mockOrigin}/github/login/oauth/access_token`,
        userProfileURL: `${mockOrigin}/github/api/v3/user`,
      }),
    });
  }

  authenticate(req: Request, options: Record<string, unknown>) {
    const state = (req as Request & { oauthState?: string }).oauthState;
    if (state) {
      options.state = state;
    }
    super.authenticate(req, options);
  }

  async validate(
    accessToken: string,
    refreshToken: string,
    profile: Profile
  ): Promise<User> {
    try {
      // Search federated credentials where provider is GitHub and subject is profile.id
      // if not found, create new user and insert into federated credentials
      // If found, then get user ID from federated credential
      const identity = await this.authService.getUserCredential(
        profile.id,
        IdentityProvider.GITHUB
      );
      if (!identity) {
        const email = profile.emails?.[0]?.value;
        if (!email) {
          throw new UnauthorizedException(
            'GitHub OAuth did not return an email address'
          );
        }

        return this.userService.createUser(
          {
            email,
            firstName: profile.displayName || profile.username || 'GitHub User',
            lastName: undefined,
            picture: profile.photos?.[0]?.value,
          },
          {
            provider: IdentityProvider.GITHUB,
            providerUserId: profile.id,
          }
        );
      }

      const user = await this.authService.validateUser(identity.userId);
      if (!user) {
        throw new UnauthorizedException();
      }
      return user;
    } catch (err) {
      this.logger.error('GitHub OAuth validation failed', err);
      throw err;
    }
  }
}
