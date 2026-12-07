import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from 'nestjs-prisma';
import { UserService } from 'src/auth/user/user.service';
import { TeamMembershipsService } from './team-memberships.service';

describe('TeamMembershipsService invitations', () => {
  let service: TeamMembershipsService;
  let prisma: {
    team: { findUnique: ReturnType<typeof vi.fn> };
    teamMembership: { findUnique: ReturnType<typeof vi.fn> };
    teamInvitation: {
      findUnique: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
    };
  };
  let userService: {
    mustGetUser: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    prisma = {
      team: { findUnique: vi.fn() },
      teamMembership: { findUnique: vi.fn() },
      teamInvitation: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
      },
    };
    userService = {
      mustGetUser: vi.fn(),
    };
    service = new TeamMembershipsService(
      prisma as unknown as PrismaService,
      userService as unknown as UserService,
      {} as EventEmitter2
    );
  });

  it('only lists invitations for owners and admins', async () => {
    prisma.team.findUnique.mockResolvedValue({ ownerId: 'owner-id' });
    prisma.teamMembership.findUnique.mockResolvedValue({
      role: 'MEMBER',
    });

    await expect(service.listInvitations('member-id', 'team-id')).rejects.toThrow(
      'You do not have permission to view team invitations.'
    );
    expect(prisma.teamInvitation.findMany).not.toHaveBeenCalled();
  });

  it('does not include invitation tokens when listing invitations', async () => {
    prisma.team.findUnique.mockResolvedValue({ ownerId: 'owner-id' });
    prisma.teamInvitation.findMany.mockResolvedValue([]);

    await service.listInvitations('owner-id', 'team-id');

    expect(prisma.teamInvitation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.not.objectContaining({ token: true }),
      })
    );
  });

  it('rejects an invitation when the authenticated email does not match', async () => {
    prisma.teamInvitation.findUnique.mockResolvedValue({
      id: 'invitation-id',
      teamId: 'team-id',
      email: 'invited@example.com',
      status: 'PENDING',
      expiresAt: new Date(Date.now() + 60_000),
      team: { ownerId: 'owner-id' },
    });
    userService.mustGetUser.mockResolvedValue({
      email: 'other@example.com',
    });

    await expect(
      service.acceptInvitation('user-id', 'invitation-token')
    ).rejects.toThrow('This invitation was issued to a different email address.');
  });
});
