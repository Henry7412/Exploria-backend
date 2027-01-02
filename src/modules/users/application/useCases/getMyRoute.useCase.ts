import { Inject, Injectable } from '@nestjs/common';

import { SavedRouteItemRecord } from '@/modules/users/domain/entities/savedRoute.types';
import {
  USERS_REPOSITORY,
  UsersRepositoryPort,
} from '@/modules/users/domain/ports/usersRepository.port';

@Injectable()
export class GetMyRouteUseCase {
  constructor(
    @Inject(USERS_REPOSITORY)
    private readonly users: UsersRepositoryPort,
  ) {}

  async execute(userId: string): Promise<{ items: SavedRouteItemRecord[] }> {
    if (!this.users.getSavedRoute) {
      return { items: [] };
    }

    const items = await this.users.getSavedRoute(userId);
    return { items };
  }
}
