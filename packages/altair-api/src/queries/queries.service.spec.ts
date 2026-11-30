import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from 'nestjs-prisma';
import { UserService } from 'src/auth/user/user.service';
import { QueriesService } from './queries.service';

describe('QueriesService', () => {
  let service: QueriesService;
  let prisma: {
    queryCollection: {
      findFirst: ReturnType<typeof vi.fn>;
    };
    queryItem: {
      updateMany: ReturnType<typeof vi.fn>;
    };
  };

  beforeEach(() => {
    prisma = {
      queryCollection: {
        findFirst: vi.fn(),
      },
      queryItem: {
        updateMany: vi.fn(),
      },
    };
    service = new QueriesService(
      prisma as unknown as PrismaService,
      {
        getPlanConfig: vi.fn(),
      } as unknown as UserService,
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
    });
  });
});
