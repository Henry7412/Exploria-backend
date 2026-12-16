import { Types } from 'mongoose';

import {
  Actor,
  PackageEntity,
  PackageProps,
} from '@/modules/packages/domain/entities/package.entity';
import { PackagesDocument } from '@/modules/packages/infrastructure/persistence/packages.schema';
import { CoinTypesEnum } from '@/Shared/Domain/Enums/coinTypes.enum';

/** Documento Mongo en formato `lean()` (objeto plano, con `_id`). */
export type PackageLean = PackagesDocument & { _id: Types.ObjectId };

const toActor = (raw: Actor | null | undefined): Actor | null =>
  raw
    ? { names: raw.names, lastNames: raw.lastNames, picture: raw.picture }
    : null;

export const toPackageEntity = (doc: PackageLean): PackageEntity =>
  PackageEntity.restore({
    id: doc._id.toString(),
    name: doc.name,
    credits: doc.credits,
    amount: doc.amount,
    coin: doc.coin ?? CoinTypesEnum.PEN,
    active: doc.active,
    disable: doc.disable,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt ?? null,
    deletedAt: doc.deletedAt ?? null,
    createdBy: toActor(doc.createdBy),
    updatedBy: toActor(doc.updatedBy),
    deletedBy: toActor(doc.deletedBy),
  });

/** Datos a persistir. Los actores nulos se omiten (como antes en Mongo). */
export const toPackagePersistence = (
  props: PackageProps,
): Record<string, unknown> => ({
  name: props.name,
  credits: props.credits,
  amount: props.amount,
  coin: props.coin,
  active: props.active,
  disable: props.disable,
  createdAt: props.createdAt,
  updatedAt: props.updatedAt,
  deletedAt: props.deletedAt,
  ...(props.createdBy && { createdBy: props.createdBy }),
  ...(props.updatedBy && { updatedBy: props.updatedBy }),
  ...(props.deletedBy && { deletedBy: props.deletedBy }),
});
