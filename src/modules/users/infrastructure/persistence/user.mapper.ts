import { Types } from 'mongoose';

import { UserEntity } from '@/modules/users/domain/entities/user.entity';
import { UserDocument } from '@/modules/users/infrastructure/persistence/user.schema';
import { UserRoleEnum } from '@/Shared/Domain/Enums/userRole.enum';

export type UserLean = UserDocument & { _id: Types.ObjectId };

export const toUserEntity = (doc: UserLean): UserEntity =>
  UserEntity.restore({
    id: doc._id.toString(),
    username: doc.username ?? null,
    names: doc.names,
    lastNames: doc.lastNames,
    zipCode: doc.zipCode ?? '+51',
    phoneNumber: doc.phoneNumber ?? null,
    email: doc.email ?? null,
    password: doc.password ?? null,
    picture: doc.picture ?? null,
    dateOfBirth: doc.dateOfBirth ?? null,
    nationalityId: doc.nationality ? doc.nationality.toString() : null,
    planId: doc.plan ? doc.plan.toString() : null,
    subscriptionId: doc.subscriptionId ? doc.subscriptionId.toString() : null,
    interest: doc.interest ?? [],
    jobTitle: doc.jobTitle ?? null,
    hobbies: doc.hobbies ?? null,
    languages: doc.languages ?? [],
    aboutMe: doc.aboutMe ?? null,
    funFact: doc.funFact ?? null,
    favoriteFoods: doc.favoriteFoods ?? null,
    medicalConsiderations: doc.medicalConsiderations ?? null,
    voiceTones: doc.voiceTones ?? [],
    perspectives: doc.perspectives ?? [],
    role: doc.role ?? UserRoleEnum.USER,
    active: doc.active,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt ?? null,
  });
