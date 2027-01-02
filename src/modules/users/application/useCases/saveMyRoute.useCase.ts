import { Inject, Injectable } from '@nestjs/common';

import { SavedRouteItemRecord } from '@/modules/users/domain/entities/savedRoute.types';
import { UserNotFoundError } from '@/modules/users/domain/errors/users.errors';
import {
  USERS_REPOSITORY,
  UsersRepositoryPort,
} from '@/modules/users/domain/ports/usersRepository.port';

const MAX_SAVED_ROUTE_ITEMS = 50;

@Injectable()
export class SaveMyRouteUseCase {
  constructor(
    @Inject(USERS_REPOSITORY)
    private readonly users: UsersRepositoryPort,
  ) {}

  async execute(
    userId: string,
    rawItems: SavedRouteItemRecord[],
  ): Promise<{ items: SavedRouteItemRecord[] }> {
    const seen = new Set<string>();
    const normalized: SavedRouteItemRecord[] = [];

    for (const item of rawItems) {
      const id = item.id.trim();
      if (!id || seen.has(id)) continue;
      seen.add(id);

      normalized.push({
        id,
        slug: item.slug.trim(),
        kind: item.kind === 'gastronomy' ? 'gastronomy' : 'destination',
        title: item.title.trim().slice(0, 120),
        subtitle: item.subtitle.trim().slice(0, 240),
        meta: item.meta.trim().slice(0, 100),
        image: item.image.trim().slice(0, 300),
        prompt: item.prompt.trim().slice(0, 500),
        addedAt:
          typeof item.addedAt === 'number' && Number.isFinite(item.addedAt)
            ? item.addedAt
            : Date.now(),
      });

      if (normalized.length >= MAX_SAVED_ROUTE_ITEMS) break;
    }

    if (!this.users.replaceSavedRoute) {
      return { items: normalized };
    }

    const saved = await this.users.replaceSavedRoute(userId, normalized);
    if (!saved) {
      throw new UserNotFoundError();
    }

    return { items: saved };
  }
}
