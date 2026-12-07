import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from 'nestjs-prisma';
import { UserService } from 'src/auth/user/user.service';
import { TeamsService } from 'src/teams/teams.service';
import { TeamMembershipsService } from 'src/team-memberships/team-memberships.service';
import { QueryCollectionsService } from './query-collections.service';

describe('QueryCollectionsService security', () => {
  let service: QueryCollectionsService;
  let create: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    create = vi.fn().mockResolvedValue({ id: 'collection-id' });
    service = new QueryCollectionsService(
      {
        workspace: {
          findFirst: vi
            .fn()
            .mockResolvedValueOnce({ id: 'workspace-id' })
            .mockResolvedValueOnce({ ownerId: 'owner-id' }),
        },
        queryItem: {
          findMany: vi.fn().mockResolvedValue([]),
        },
        queryCollection: { create },
      } as unknown as PrismaService,
      {
        getPlanConfig: vi.fn().mockResolvedValue({ maxQueryCount: 10 }),
      } as unknown as UserService,
      {} as TeamsService,
      {} as TeamMembershipsService,
      { emit: vi.fn() } as unknown as EventEmitter2
    );
  });

  it('only passes allowlisted query fields to Prisma nested creates', async () => {
    const query = {
      name: 'query',
      content: { version: 1 },
      SharedQuery: { connect: [{ shareId: 'victim-share' }] },
    };

    await service.create('user-id', {
      name: 'collection',
      queries: [query],
    } as never);

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          queries: {
            create: [{ name: 'query', content: { version: 1 } }],
          },
        }),
      })
    );
  });
});
