import { PRO_PLAN_ID } from '@altairgraphql/db';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from 'nestjs-prisma';
import { UserService } from 'src/auth/user/user.service';
import { TeamMembershipsService } from 'src/team-memberships/team-memberships.service';
import { EVENTS } from 'src/common/events';
import { InvalidRequestException } from 'src/exceptions/invalid-request.exception';
import { CreateQueryDto } from './dto/create-query.dto';
import { UpdateQueryDto } from './dto/update-query.dto';
import {
  queryItemWhereOwner,
  queryItemWhereOwnerOrMember,
  collectionWhereOwnerOrMember,
} from 'src/common/where-clauses';
import { getTelemetry } from 'src/telemetry/telemetry';

const DEFAULT_QUERY_REVISION_LIMIT = 10;

@Injectable()
export class QueriesService {
  private readonly telemetry = getTelemetry();
  constructor(
    private readonly prisma: PrismaService,
    private readonly userService: UserService,
    private readonly teamMembershipsService: TeamMembershipsService,
    private readonly eventService: EventEmitter2
  ) {}

  async create(userId: string, createQueryDto: CreateQueryDto) {
    // TODO: validate the query content using class-validator
    if (
      !createQueryDto.collectionId ||
      !createQueryDto.name ||
      !createQueryDto.content ||
      !createQueryDto.content.query ||
      createQueryDto.content.version !== 1
    ) {
      throw new BadRequestException();
    }

    // Create new create method that allows team members to create queries if on a pro plan
    if (
      (await this.getPlanConfigByCollection(createQueryDto.collectionId))?.id ===
      PRO_PLAN_ID
    ) {
      // Allow team members to create queries. We will apply this to pro plan users only for now and open up when it is more stable.
      return this.createV2(userId, createQueryDto);
    }
    const userPlanConfig = await this.getPlanConfig(userId);
    const userPlanMaxQueryCount = userPlanConfig?.maxQueryCount ?? 0;
    const queryCount = await this.prisma.queryItem.count({
      where: {
        ...queryItemWhereOwner(userId),
      },
    });
    if (queryCount >= userPlanMaxQueryCount) {
      throw new InvalidRequestException('ERR_MAX_QUERY_COUNT');
    }

    // specified collection is owned by the user
    const validCollection = await this.prisma.queryCollection.findMany({
      where: {
        id: createQueryDto.collectionId,
        workspace: {
          ownerId: userId,
        },
      },
    });

    if (!validCollection.length) {
      throw new InvalidRequestException(
        'ERR_PERM_DENIED',
        'You do not have the permission to add a query to this collection'
      );
    }

    const res = await this.prisma.queryItem.create({
      data: {
        collectionId: createQueryDto.collectionId,
        name: createQueryDto.name,
        queryVersion: createQueryDto.content.version,
        content: createQueryDto.content,
      },
    });

    // add new revision
    await this.addQueryRevision(userId, res.id);

    this.eventService.emit(EVENTS.QUERY_UPDATE, { id: res.id });

    this.telemetry.incrementMetric('query.create');

    return res;
  }

  async createV2(userId: string, createQueryDto: CreateQueryDto) {
    // Use the team owner's plan config for the limit checks
    const ownerId = await this.getCollectionOwnerId(createQueryDto.collectionId);
    if (!ownerId) {
      throw new InvalidRequestException('ERR_PERM_DENIED');
    }

    const userPlanConfig = await this.getPlanConfig(ownerId);
    const userPlanMaxQueryCount = userPlanConfig?.maxQueryCount ?? 0;
    // If the user has a pro plan, they can create unlimited queries. So skip the check for the query count.
    // Otherwise, count the queries in the user's personal workspace and the team workspaces they own
    if (userPlanMaxQueryCount < Infinity) {
      // Team owners also own team workspaces, so this should work for both team and personal workspaces
      const queryCount = await this.prisma.queryItem.count({
        where: {
          ...queryItemWhereOwner(ownerId),
        },
      });
      if (queryCount >= userPlanMaxQueryCount) {
        throw new InvalidRequestException('ERR_MAX_QUERY_COUNT');
      }
    }

    // specified collection is owned by the user or the user's team
    const validCollection = await this.prisma.queryCollection.findMany({
      where: {
        id: createQueryDto.collectionId,
        ...collectionWhereOwnerOrMember(userId),
      },
    });

    if (!validCollection.length) {
      throw new InvalidRequestException(
        'ERR_PERM_DENIED',
        'You do not have the permission to add a query to this collection'
      );
    }

    const res = await this.prisma.queryItem.create({
      data: {
        collectionId: createQueryDto.collectionId,
        name: createQueryDto.name,
        queryVersion: createQueryDto.content.version,
        content: createQueryDto.content,
      },
    });

    // add new revision
    await this.addQueryRevision(userId, res.id);

    this.eventService.emit(EVENTS.QUERY_UPDATE, { id: res.id });

    this.telemetry.incrementMetric('query.create');

    return res;
  }

  async findAll(userId: string) {
    const res = await this.prisma.queryItem.findMany({
      where: {
        ...queryItemWhereOwnerOrMember(userId),
      },
    });

    this.telemetry.setGauge('query.list.count', res.length);

    return res;
  }

  async findOne(userId: string, id: string) {
    const query = await this.prisma.queryItem.findFirst({
      where: {
        id,
        ...queryItemWhereOwnerOrMember(userId),
      },
    });

    if (!query) {
      throw new NotFoundException();
    }

    return query;
  }

  async update(userId: string, id: string, updateQueryDto: UpdateQueryDto) {
    const query = updateQueryDto.collectionId
      ? await this.prisma.queryItem.findFirst({
          where: {
            id,
            ...queryItemWhereOwnerOrMember(userId),
          },
          select: {
            collection: {
              select: {
                workspaceId: true,
              },
            },
          },
        })
      : undefined;

    if (updateQueryDto.collectionId) {
      const validCollection = await this.prisma.queryCollection.findFirst({
        where: {
          id: updateQueryDto.collectionId,
          ...collectionWhereOwnerOrMember(userId),
        },
        select: {
          workspaceId: true,
        },
      });

      if (!validCollection) {
        throw new InvalidRequestException(
          'ERR_PERM_DENIED',
          'You do not have the permission to add a query to this collection'
        );
      }

      if (
        query &&
        query.collection.workspaceId !== validCollection.workspaceId
      ) {
        await this.assertCanMoveFromWorkspace(
          userId,
          query.collection.workspaceId
        );
      }
    }

    const res = await this.prisma.queryItem.updateMany({
      where: {
        id,
        ...queryItemWhereOwnerOrMember(userId),
      },
      data: {
        name: updateQueryDto.name,
        collectionId: updateQueryDto.collectionId,
        content: updateQueryDto.content,
      },
    });

    if (res.count) {
      this.eventService.emit(EVENTS.QUERY_UPDATE, { id });
      this.telemetry.incrementMetric('query.updated');

      // add new revision
      await this.addQueryRevision(userId, id);
    }

    return res;
  }

  private async assertCanMoveFromWorkspace(
    userId: string,
    workspaceId: string
  ) {
    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { teamId: true },
    });

    if (workspace?.teamId) {
      await this.teamMembershipsService.assertTeamRole(
        userId,
        workspace.teamId,
        ['OWNER', 'ADMIN'],
        'Only team owners and admins can move team content between workspaces.'
      );
    }
  }

  async remove(userId: string, id: string) {
    const res = await this.prisma.queryItem.deleteMany({
      where: {
        id,
        ...queryItemWhereOwner(userId),
      },
    });

    if (res.count) {
      this.eventService.emit(EVENTS.QUERY_UPDATE, { id });
      this.telemetry.incrementMetric('query.deleted');
    }

    return res;
  }

  /**
   * Create (or return existing) share link for a query.
   * Only the owner or team member may share.
   */
  async sharePublicQuery(userId: string, queryId: string) {
    // Verify the user has access to the query
    const query = await this.findOne(userId, queryId);

    // Check if a share already exists
    const existing = await this.prisma.sharedQuery.findFirst({
      where: { queryId, sharedBy: userId },
    });
    if (existing) {
      return existing;
    }

    const shared = await this.prisma.sharedQuery.create({
      data: {
        queryId,
        sharedBy: userId,
      },
    });

    this.telemetry.incrementMetric('query.share.create');
    return shared;
  }

  /**
   * Revoke a shared link for a query.
   */
  async unsharePublicQuery(userId: string, queryId: string) {
    const result = await this.prisma.sharedQuery.deleteMany({
      where: {
        queryId,
        OR: [
          { sharedBy: userId },
          {
            query: {
              collection: {
                workspace: {
                  team: {
                    OR: [
                      { ownerId: userId },
                      {
                        TeamMemberships: {
                          some: {
                            userId,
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
    this.telemetry.incrementMetric('query.share.revoke');
    return result;
  }

  /**
   * Fetch a shared query by its public shareId. No auth required.
   */
  async getSharedPublicQuery(shareId: string) {
    const shared = await this.prisma.sharedQuery.findUnique({
      where: { shareId },
      include: {
        query: true,
      },
    });
    if (!shared) {
      throw new NotFoundException('Shared query not found');
    }
    this.telemetry.incrementMetric('shared_query.accessed');
    return shared;
  }

  async count(userId: string, ownOnly = true) {
    const cnt = await this.prisma.queryItem.count({
      where: {
        ...(ownOnly
          ? queryItemWhereOwner(userId)
          : queryItemWhereOwnerOrMember(userId)),
      },
    });

    this.telemetry.setGauge('query.list.count', cnt);

    return cnt;
  }

  async listRevisions(userId: string, queryId: string) {
    const res = await this.prisma.queryItemRevision.findMany({
      where: {
        queryItem: {
          id: queryId,
          ...queryItemWhereOwnerOrMember(userId),
        },
      },
      include: {
        createdByUser: {
          select: {
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    });

    this.telemetry.setGauge('query.revision.list.count', res.length);

    return res;
  }

  async restoreRevision(userId: string, revisionId: string) {
    const revision = await this.prisma.queryItemRevision.findUnique({
      where: {
        id: revisionId,
      },
    });

    if (!revision) {
      throw new NotFoundException();
    }

    // check if the user has access to the query
    const query = await this.findOne(userId, revision.queryItemId);
    if (!query) {
      throw new NotFoundException();
    }

    const revisionContent = revision.content;

    if (!revisionContent) {
      throw new BadRequestException();
    }

    const result = await this.prisma.queryItem.update({
      where: {
        id: revision.queryItemId,
      },
      data: {
        name: revision.name,
        content: revisionContent,
        collectionId: revision.collectionId,
      },
    });

    this.telemetry.incrementMetric('query.revision.restore');
    return result;
  }

  private async getPlanConfig(userId: string) {
    // TODO: check the team workspace owner quota for the plan config, not the current user's quota (now done in createV2 method)
    // currently the assumption is that the user is the owner of the workspace, and is the only one that can create queries

    const userPlanConfig = await this.userService.getPlanConfig(userId);
    return userPlanConfig;
  }

  private async getCollectionOwnerId(collectionId: string) {
    const res = await this.prisma.queryCollection.findFirst({
      where: {
        id: collectionId,
      },
      select: {
        workspace: {
          select: {
            ownerId: true, // Team owners also own team workspaces, so this should work for both team and personal workspaces
          },
        },
      },
    });

    if (!res) {
      return;
    }

    return res.workspace.ownerId;
  }

  private async getPlanConfigByCollection(collectionId: string) {
    const ownerId = await this.getCollectionOwnerId(collectionId);

    if (!ownerId) {
      return;
    }

    const userPlanConfig = await this.getPlanConfig(ownerId);
    return userPlanConfig;
  }

  private async addQueryRevision(userId: string, queryId: string) {
    // check the query workspace owner quota for query revisions
    // if the quota is exceeded, delete the oldest revision
    const userPlanConfig = await this.getPlanConfig(userId);
    const userPlanQueryRevisionLimit =
      userPlanConfig?.queryRevisionLimit ?? DEFAULT_QUERY_REVISION_LIMIT;
    const query = await this.findOne(userId, queryId);
    const queryContent = query.content;

    if (!queryContent) {
      throw new BadRequestException();
    }

    const res = await this.prisma.queryItemRevision.create({
      data: {
        queryItemId: queryId,
        createdById: userId,
        name: query.name,
        content: queryContent,
        collectionId: query.collectionId,
      },
    });

    // delete the oldest revision if the limit is exceeded
    const revisions = await this.prisma.queryItemRevision.count({
      where: {
        queryItemId: queryId,
      },
    });
    if (revisions > userPlanQueryRevisionLimit) {
      const oldestRevision = await this.prisma.queryItemRevision.findFirst({
        where: {
          queryItemId: queryId,
        },
        orderBy: {
          createdAt: 'asc',
        },
      });

      if (!oldestRevision) {
        return res;
      }
      await this.prisma.queryItemRevision.delete({
        where: {
          id: oldestRevision.id,
        },
      });
    }

    this.telemetry.incrementMetric('query.revision.create');

    return res;
  }
}
