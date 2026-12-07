import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from 'nestjs-prisma';
import { UserService } from 'src/auth/user/user.service';
import { TeamMembershipsService } from 'src/team-memberships/team-memberships.service';
import { QueriesService } from './queries.service';

describe('QueriesService public sharing', () => {
  let service: QueriesService;
  let deleteMany: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    deleteMany = vi.fn().mockResolvedValue({ count: 1 });
    service = new QueriesService(
      { sharedQuery: { deleteMany } } as unknown as PrismaService,
      {} as UserService,
      {} as TeamMembershipsService,
      {} as EventEmitter2
    );
  });

  it('allows team owners and admins to revoke any share for a team query', async () => {
    await service.unsharePublicQuery('user-id', 'query-id');

    expect(deleteMany).toHaveBeenCalledWith({
      where: {
        queryId: 'query-id',
        OR: [
          { sharedBy: 'user-id' },
          {
            query: {
              collection: {
                workspace: {
                  team: {
                    OR: [
                      { ownerId: 'user-id' },
                      {
                        TeamMemberships: {
                          some: {
                            userId: 'user-id',
                            role: 'ADMIN',
                          },
                        },
                      },
                    ],
                  },
                },
              },
            },
          },
        ],
      },
    });
  });
});
