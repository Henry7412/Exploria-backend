import {
  AssignUserPlanInput,
  CreateUserInput,
  UpdateUserChatPreferencesInput,
  UpdateUserProfileInput,
  UserEntity,
} from '@/modules/users/domain/entities/user.entity';
import { SavedRouteItemRecord } from '@/modules/users/domain/entities/savedRoute.types';
import { UserRoleEnum } from '@/Shared/Domain/Enums/userRole.enum';

export const USERS_REPOSITORY = Symbol('USERS_REPOSITORY');

export interface AdminUserRowView {
  _id: string;
  username: string | null;
  names: string;
  lastNames: string;
  email: string | null;
  phoneNumber: string | null;
  role: UserRoleEnum;
  active: boolean;
  availableCredits: number;
  pendingCredits: number;
  createdAt: Date;
}

export interface ListUsersAdminParams {
  page: number;
  pageSize: number;
  search?: string;
  role?: UserRoleEnum;
  active?: boolean;
}

export interface PagedAdminUsers {
  items: AdminUserRowView[];
  total: number;
}

export interface UsersRepositoryPort {
  findActiveById(id: string): Promise<UserEntity | null>;
  findById?(id: string): Promise<UserEntity | null>;
  findByIdentifier(identifier: string): Promise<UserEntity | null>;
  findByEmailOrPhone(emailOrPhone: string): Promise<UserEntity | null>;
  existsByUsername(username: string): Promise<boolean>;
  existsByEmail(email: string): Promise<boolean>;
  existsByEmailOrPhone(emailOrPhone: string): Promise<boolean>;
  create(input: CreateUserInput): Promise<UserEntity>;
  updateProfile(userId: string, data: UpdateUserProfileInput): Promise<void>;
  updatePassword(userId: string, hashedPassword: string): Promise<void>;
  assignPlan(userId: string, input: AssignUserPlanInput): Promise<void>;
  updateChatPreferences(
    userId: string,
    prefs: UpdateUserChatPreferencesInput,
  ): Promise<boolean>;
  listPaginatedForAdmin?(
    params: ListUsersAdminParams,
  ): Promise<PagedAdminUsers>;
  updateRole?(userId: string, role: UserRoleEnum): Promise<boolean>;
  updateActive?(userId: string, active: boolean): Promise<boolean>;
  getSavedRoute?(userId: string): Promise<SavedRouteItemRecord[]>;
  replaceSavedRoute?(
    userId: string,
    items: SavedRouteItemRecord[],
  ): Promise<SavedRouteItemRecord[] | null>;
}
