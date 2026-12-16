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
import { UsersRepositoryPort } from '@/modules/users/domain/ports/usersRepository.port';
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

  async findByEmailOrPhone(emailOrPhone: string): Promise<UserEntity | null> {
    const doc = await this.model
      .findOne({
        $or: [{ email: emailOrPhone }, { phoneNumber: emailOrPhone }],
        active: true,
      })
      .lean<UserLean>()
      .exec();

    return doc ? toUserEntity(doc) : null;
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
    if (prefs.perspectives !== undefined) set.perspectives = prefs.perspectives;
    if (prefs.voiceTones !== undefined) set.voiceTones = prefs.voiceTones;

    if (Object.keys(set).length > 0) {
      await this.model.updateOne({ _id: userId }, { $set: set }).exec();
    }

    return true;
  }
}
