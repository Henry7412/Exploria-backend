import { UserRoleEnum } from '@/Shared/Domain/Enums/userRole.enum';
import { ProfessionalViewEnum } from '@/Shared/Infrastructure/Common/Enum/ProfessionalView.enum';
import { VoiceToneEnum } from '@/Shared/Infrastructure/Common/Enum/VoiceTone.enum';

export interface UserProps {
  id: string;
  username?: string | null;
  names: string;
  lastNames: string;
  zipCode: string;
  phoneNumber: string | null;
  email: string | null;
  password: string | null;
  picture: string | null;
  dateOfBirth: string | null;
  nationalityId: string | null;
  planId: string | null;
  subscriptionId: string | null;
  interest: string[];
  jobTitle: string | null;
  hobbies: string | null;
  languages: string[];
  aboutMe: string | null;
  funFact: string | null;
  favoriteFoods: string | null;
  medicalConsiderations: string | null;
  voiceTones: VoiceToneEnum[];
  perspectives: ProfessionalViewEnum[];
  role?: UserRoleEnum;
  active: boolean;
  createdAt: Date;
  updatedAt: Date | null;
}

export interface CreateUserInput {
  username?: string | null;
  names: string;
  lastNames: string;
  email?: string | null;
  phoneNumber?: string | null;
  password: string;
}

export interface UpdateUserProfileInput {
  names?: string;
  lastNames?: string;
  email?: string;
  phoneNumber?: string;
  dateOfBirth?: string;
  picture?: string;
  hobbies?: string;
  jobTitle?: string;
  interest?: string[];
  languages?: string[];
  zipCode?: string;
  nationalityId?: string;
  aboutMe?: string;
  funFact?: string;
  favoriteFoods?: string;
  medicalConsiderations?: string;
}

export interface UpdateUserChatPreferencesInput {
  jobTitle?: string;
  favoriteFoods?: string;
  medicalConsiderations?: string;
  funFact?: string;
  perspectives?: ProfessionalViewEnum[];
  voiceTones?: VoiceToneEnum[];
}

export interface AssignUserPlanInput {
  planId?: string;
  subscriptionId?: string;
}

export class UserEntity {
  private constructor(private readonly props: UserProps) {}

  static restore(props: UserProps): UserEntity {
    return new UserEntity({ ...props });
  }

  get id(): string {
    return this.props.id;
  }
  get username(): string | null {
    return this.props.username ?? null;
  }
  get names(): string {
    return this.props.names;
  }
  get lastNames(): string {
    return this.props.lastNames;
  }
  get email(): string | null {
    return this.props.email;
  }
  get phoneNumber(): string | null {
    return this.props.phoneNumber;
  }
  get password(): string | null {
    return this.props.password;
  }
  get picture(): string | null {
    return this.props.picture;
  }
  get planId(): string | null {
    return this.props.planId;
  }
  get subscriptionId(): string | null {
    return this.props.subscriptionId;
  }
  get role(): UserRoleEnum {
    return this.props.role ?? UserRoleEnum.USER;
  }
  get active(): boolean {
    return this.props.active;
  }

  toProps(): UserProps {
    return { ...this.props };
  }
}
