import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';

import {
  AssignUserPlanInput,
  CreateUserInput,
  UpdateUserChatPreferencesInput,
  UpdateUserProfileInput,
  UserEntity,
} from '@/modules/users/domain/entities/user.entity';
import { SavedRouteItemRecord } from '@/modules/users/domain/entities/savedRoute.types';
import {
  AdminUserRowView,
  ListUsersAdminParams,
  PagedAdminUsers,
  UsersRepositoryPort,
} from '@/modules/users/domain/ports/usersRepository.port';
import { UserRoleEnum } from '@/Shared/Domain/Enums/userRole.enum';
import { PaymentStatusEnum } from '@/Shared/Infrastructure/Common/Enum/PaymentStatus.enum';
import {
  toUserEntity,
  UserLean,
} from '@/modules/users/infrastructure/persistence/user.mapper';
import { UserDocument } from '@/modules/users/infrastructure/persistence/user.schema';

@Injectable()
export class MongoUsersRepository implements UsersRepositoryPort {
  constructor(
    @InjectModel('Users') private readonly model: Model<UserDocument>,
  ) {}

  async findActiveById(id: string): Promise<UserEntity | null> {
    if (!Types.ObjectId.isValid(id)) return null;

    const doc = await this.model
      .findOne({ _id: id, active: true })
      .lean<UserLean>()
      .exec();

    return doc ? toUserEntity(doc) : null;
  }

  async findById(id: string): Promise<UserEntity | null> {
    if (!Types.ObjectId.isValid(id)) return null;

    const doc = await this.model.findOne({ _id: id }).lean<UserLean>().exec();
    return doc ? toUserEntity(doc) : null;
  }

  async findByIdentifier(identifier: string): Promise<UserEntity | null> {
    const normalized = identifier.trim().toLowerCase();
    if (!normalized) return null;

    const doc = await this.model
      .findOne({
        $or: [
          { username: normalized },
          { email: normalized },
          { phoneNumber: normalized },
        ],
        active: true,
      })
      .lean<UserLean>()
      .exec();

    return doc ? toUserEntity(doc) : null;
  }

  async findByEmailOrPhone(emailOrPhone: string): Promise<UserEntity | null> {
    return this.findByIdentifier(emailOrPhone);
  }

  async existsByUsername(username: string): Promise<boolean> {
    const normalized = username.trim().toLowerCase();
    if (!normalized) return false;
    const exists = await this.model.exists({ username: normalized }).exec();
    return Boolean(exists);
  }

  async existsByEmail(email: string): Promise<boolean> {
    const normalized = email.trim().toLowerCase();
    if (!normalized) return false;
    const exists = await this.model.exists({ email: normalized }).exec();
    return Boolean(exists);
  }

  async existsByEmailOrPhone(emailOrPhone: string): Promise<boolean> {
    const filter: FilterQuery<UserDocument> = emailOrPhone.includes('@')
      ? { email: emailOrPhone }
      : { phoneNumber: emailOrPhone };

    const exists = await this.model.exists(filter).exec();
    return Boolean(exists);
  }

  async create(input: CreateUserInput): Promise<UserEntity> {
    const created = await this.model.create({
      username: input.username ?? null,
      names: input.names,
      lastNames: input.lastNames,
      email: input.email ?? null,
      phoneNumber: input.phoneNumber ?? null,
      password: input.password,
    });

    return toUserEntity(created.toObject() as UserLean);
  }

  async updateProfile(
    userId: string,
    data: UpdateUserProfileInput,
  ): Promise<void> {
    const { nationalityId, ...rest } = data;
    const payload: Record<string, unknown> = { ...rest };

    if (nationalityId !== undefined) {
      payload.nationality = Types.ObjectId.isValid(nationalityId)
        ? new Types.ObjectId(nationalityId)
        : nationalityId;
    }

    await this.model.findOneAndUpdate({ _id: userId }, payload).exec();
  }

  async updatePassword(userId: string, hashedPassword: string): Promise<void> {
    await this.model
      .updateOne(
        { _id: userId, active: true },
        { $set: { password: hashedPassword, updatedAt: new Date() } },
      )
      .exec();
  }

  async assignPlan(userId: string, input: AssignUserPlanInput): Promise<void> {
    const set: Record<string, unknown> = {};
    if (input.planId !== undefined) {
      set.plan = new Types.ObjectId(input.planId);
    }
    if (input.subscriptionId !== undefined) {
      set.subscriptionId = new Types.ObjectId(input.subscriptionId);
    }

    if (Object.keys(set).length === 0) return;

    await this.model.findByIdAndUpdate(userId, set, { new: true }).exec();
  }

  async updateChatPreferences(
    userId: string,
    prefs: UpdateUserChatPreferencesInput,
  ): Promise<boolean> {
    const exists = await this.model
      .exists({ _id: userId, active: true })
      .exec();
    if (!exists) return false;

    const set: Record<string, unknown> = {};
    if (prefs.jobTitle !== undefined) set.jobTitle = prefs.jobTitle;
    if (prefs.favoriteFoods !== undefined)
      set.favoriteFoods = prefs.favoriteFoods;
    if (prefs.medicalConsiderations !== undefined)
      set.medicalConsiderations = prefs.medicalConsiderations;
    if (prefs.funFact !== undefined) set.funFact = prefs.funFact;
    if (prefs.perspectives !== undefined) set.perspectives = prefs.perspectives;
    if (prefs.voiceTones !== undefined) set.voiceTones = prefs.voiceTones;

    if (Object.keys(set).length > 0) {
      set.updatedAt = new Date();
      await this.model.updateOne({ _id: userId }, { $set: set }).exec();
    }

    return true;
  }

  async listPaginatedForAdmin(
    params: ListUsersAdminParams,
  ): Promise<PagedAdminUsers> {
    const { page, pageSize, search, role, active } = params;
    const skip = (page - 1) * pageSize;

    const match: FilterQuery<UserDocument> = {};
    if (role) {
      if (role === UserRoleEnum.USER) {
        match.$or = [{ role: UserRoleEnum.USER }, { role: { $exists: false } }];
      } else {
        match.role = role;
      }
    }
    if (typeof active === 'boolean') {
      match.active = active;
    }

    const trimmedSearch = search?.trim();
    if (trimmedSearch) {
      const escaped = trimmedSearch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      const searchClause = {
        $or: [
          { names: regex },
          { lastNames: regex },
          { username: regex },
          { email: regex },
        ],
      };

      if (match.$or) {
        match.$and = [{ $or: match.$or }, searchClause];
        delete match.$or;
      } else {
        match.$or = searchClause.$or;
      }
    }

    const [rows, total] = await Promise.all([
      this.model
        .aggregate<AdminUserRowView>([
          { $match: match },
          { $sort: { createdAt: -1 } },
          { $skip: skip },
          { $limit: pageSize },
          {
            $lookup: {
              from: 'credits',
              localField: '_id',
              foreignField: 'userId',
              as: 'creditDocs',
            },
          },
          {
            $project: {
              _id: { $toString: '$_id' },
              username: { $ifNull: ['$username', null] },
              names: { $ifNull: ['$names', ''] },
              lastNames: { $ifNull: ['$lastNames', ''] },
              email: { $ifNull: ['$email', null] },
              phoneNumber: { $ifNull: ['$phoneNumber', null] },
              role: { $ifNull: ['$role', UserRoleEnum.USER] },
              active: { $ifNull: ['$active', true] },
              createdAt: '$createdAt',
              availableCredits: {
                $sum: {
                  $map: {
                    input: {
                      $filter: {
                        input: '$creditDocs',
                        as: 'c',
                        cond: {
                          $and: [
                            { $eq: ['$$c.active', true] },
                            { $gt: ['$$c.quantity', 0] },
                            {
                              $ne: ['$$c.payment', PaymentStatusEnum.CANCELED],
                            },
                          ],
                        },
                      },
                    },
                    as: 'ac',
                    in: '$$ac.quantity',
                  },
                },
              },
              pendingCredits: {
                $sum: {
                  $map: {
                    input: {
                      $filter: {
                        input: '$creditDocs',
                        as: 'c',
                        cond: {
                          $and: [
                            { $eq: ['$$c.active', false] },
                            { $gt: ['$$c.quantity', 0] },
                            {
                              $eq: ['$$c.payment', PaymentStatusEnum.REQUESTED],
                            },
                          ],
                        },
                      },
                    },
                    as: 'pc',
                    in: '$$pc.quantity',
                  },
                },
              },
            },
          },
        ])
        .exec(),
      this.model.countDocuments(match).exec(),
    ]);

    return { items: rows, total };
  }

  async updateRole(userId: string, role: UserRoleEnum): Promise<boolean> {
    if (!Types.ObjectId.isValid(userId)) return false;
    const res = await this.model
      .updateOne({ _id: userId }, { $set: { role, updatedAt: new Date() } })
      .exec();
    return res.matchedCount > 0;
  }

  async updateActive(userId: string, active: boolean): Promise<boolean> {
    if (!Types.ObjectId.isValid(userId)) return false;
    const res = await this.model
      .updateOne({ _id: userId }, { $set: { active, updatedAt: new Date() } })
      .exec();
    return res.matchedCount > 0;
  }

  async getSavedRoute(userId: string): Promise<SavedRouteItemRecord[]> {
    if (!Types.ObjectId.isValid(userId)) return [];
    const doc = await this.model
      .findOne({ _id: userId, active: true })
      .select('savedRoute')
      .lean<{ savedRoute?: SavedRouteItemRecord[] }>()
      .exec();

    return Array.isArray(doc?.savedRoute) ? doc.savedRoute : [];
  }

  async replaceSavedRoute(
    userId: string,
    items: SavedRouteItemRecord[],
  ): Promise<SavedRouteItemRecord[] | null> {
    if (!Types.ObjectId.isValid(userId)) return null;
    const res = await this.model
      .updateOne(
        { _id: userId, active: true },
        { $set: { savedRoute: items, updatedAt: new Date() } },
      )
      .exec();

    if (res.matchedCount === 0) return null;
    return items;
  }
}
