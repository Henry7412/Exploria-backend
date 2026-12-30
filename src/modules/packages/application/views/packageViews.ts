import {
  Actor,
  PackageEntity,
} from '@/modules/packages/domain/entities/package.entity';
import { CoinTypesEnum } from '@/Shared/Domain/Enums/coinTypes.enum';

/**
 * Modelos de salida de los casos de uso. Mantienen la clave `_id` para no
 * cambiar el contrato actual de la API.
 */
export interface PackageSummaryView {
  _id: string | undefined;
  name: string;
  credits: number;
  amount: number;
  createdBy: Actor | null;
}

export interface PackageListItemView {
  _id: string | undefined;
  name: string;
  credits: number;
  coin: CoinTypesEnum;
  amount: number;
  createdAt: Date;
  disable: boolean;
}

export interface PackageDetailView {
  _id: string | undefined;
  name: string;
  credits: number;
  amount: number;
  coin: CoinTypesEnum;
  disable: boolean;
}

export interface PublicPackageView extends PackageDetailView {
  createdBy: Actor | null;
  updatedBy?: Actor;
}

export const toSummaryView = (p: PackageEntity): PackageSummaryView => ({
  _id: p.id,
  name: p.name,
  credits: p.credits,
  amount: p.amount,
  createdBy: p.createdBy,
});

export const toListItemView = (p: PackageEntity): PackageListItemView => ({
  _id: p.id,
  name: p.name,
  credits: p.credits,
  coin: p.coin,
  amount: p.amount,
  createdAt: p.createdAt,
  disable: p.disable,
});

export const toDetailView = (p: PackageEntity): PackageDetailView => ({
  _id: p.id,
  name: p.name,
  credits: p.credits,
  amount: p.amount,
  coin: p.coin,
  disable: p.disable,
});

export const toPublicView = (p: PackageEntity): PublicPackageView => ({
  ...toDetailView(p),
  createdBy: p.createdBy,
  ...(p.updatedBy && { updatedBy: p.updatedBy }),
});
