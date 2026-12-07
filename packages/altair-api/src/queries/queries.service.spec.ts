import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from 'nestjs-prisma';
import { UserService } from 'src/auth/user/user.service';
import { TeamMembershipsService } from 'src/team-memberships/team-memberships.service';
import { QueriesService } from './queries.service';

describe('QueriesService', () => {
  let service: QueriesService;
  let prisma: {
    queryCollection: {
      findFirst: ReturnType<typeof vi.fn>;
    };
    queryItem: {
      findFirst: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
    };
    workspace: {
      findUnique: ReturnType<typeof vi.fn>;
    };
  };

  beforeEach(() => {
    prisma = {
      queryCollection: {
        findFirst: vi.fn(),
      },
      queryItem: {
        findFirst: vi.fn(),
        updateMany: vi.fn(),
      },
      workspace: {
        findUnique: vi.fn(),
      },
    };
    service = new QueriesService(
      prisma as unknown as PrismaService,
      {
        getPlanConfig: vi.fn(),
      } as unknown as UserService,
      {} as TeamMembershipsService,
      new EventEmitter2()
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should reject moving a query to an inaccessible collection', async () => {
    prisma.queryCollection.findFirst.mockResolvedValue(null);

    await expect(
      service.update('attacker-id', 'query-id', {
        collectionId: 'victim-collection-id',
      })
    ).rejects.toMatchObject({
      response: {
        error: {
          code: 'ERR_PERM_DENIED',
        },
      },
    });

    expect(prisma.queryItem.updateMany).not.toHaveBeenCalled();
    expect(prisma.queryCollection.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'victim-collection-id',
        workspace: {
          OR: [
            { ownerId: 'attacker-id' },
            {
              team: {
                TeamMemberships: {
                  some: { userId: 'attacker-id' },
                },
              },
            },
          ],
        },
      },
      select: {
        workspaceId: true,
      },
    });
  });

  it('rejects a team member moving a query out of the team workspace', async () => {
    prisma.queryItem.findFirst.mockResolvedValue({
      collection: { workspaceId: 'team-workspace-id' },
    });
    prisma.queryCollection.findFirst.mockResolvedValue({
      workspaceId: 'personal-workspace-id',
    });
    prisma.workspace.findUnique.mockResolvedValue({ teamId: 'team-id' });

    const teamMembershipsService = {
      assertTeamRole: vi
        .fn()
        .mockRejectedValue(new Error('team owner or admin required')),
    };
    service = new QueriesService(
      prisma as unknown as PrismaService,
      {
        getPlanConfig: vi.fn(),
      } as unknown as UserService,
      teamMembershipsService as unknown as TeamMembershipsService,
      new EventEmitter2()
    );

    await expect(
      service.update('member-id', 'query-id', {
        collectionId: 'personal-collection-id',
      })
    ).rejects.toThrow('team owner or admin required');
    expect(prisma.queryItem.updateMany).not.toHaveBeenCalled();
  });
});
