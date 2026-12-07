import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from 'nestjs-prisma';
import { UserService } from 'src/auth/user/user.service';
import { TeamsService } from 'src/teams/teams.service';
import { TeamMembershipsService } from 'src/team-memberships/team-memberships.service';
import { QueryCollectionsService } from './query-collections.service';

describe('QueryCollectionsService move authorization', () => {
  let service: QueryCollectionsService;
  let update: ReturnType<typeof vi.fn>;
  let assertTeamRole: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    update = vi.fn();
    assertTeamRole = vi
      .fn()
      .mockRejectedValue(new Error('team owner or admin required'));
    service = new QueryCollectionsService(
      {
        queryCollection: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'collection-id',
            workspaceId: 'team-workspace-id',
            parentCollectionId: null,
          }),
          update,
        },
        workspace: {
          findFirst: vi.fn().mockResolvedValue({ id: 'personal-workspace-id' }),
          findUnique: vi.fn().mockResolvedValue({ teamId: 'team-id' }),
        },
      } as unknown as PrismaService,
      {} as UserService,
      {} as TeamsService,
      { assertTeamRole } as unknown as TeamMembershipsService,
      {} as EventEmitter2
    );
  });

  it('rejects a team member moving a collection out of the team workspace', async () => {
    await expect(
      service.moveCollection('member-id', 'collection-id', {
        workspaceId: 'personal-workspace-id',
      })
    ).rejects.toThrow('team owner or admin required');
    expect(update).not.toHaveBeenCalled();
  });
});
