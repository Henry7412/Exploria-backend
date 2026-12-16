import {
  AssignUserPlanInput,
  CreateUserInput,
  UpdateUserChatPreferencesInput,
  UpdateUserProfileInput,
  UserEntity,
} from '@/modules/users/domain/entities/user.entity';

export const USERS_REPOSITORY = Symbol('USERS_REPOSITORY');

export interface UsersRepositoryPort {
  findActiveById(id: string): Promise<UserEntity | null>;
  findByEmailOrPhone(emailOrPhone: string): Promise<UserEntity | null>;
  existsByEmailOrPhone(emailOrPhone: string): Promise<boolean>;
  create(input: CreateUserInput): Promise<UserEntity>;
  updateProfile(userId: string, data: UpdateUserProfileInput): Promise<void>;
  updatePassword(userId: string, hashedPassword: string): Promise<void>;
  assignPlan(userId: string, input: AssignUserPlanInput): Promise<void>;
  updateChatPreferences(
    userId: string,
    prefs: UpdateUserChatPreferencesInput,
  ): Promise<boolean>;
}
