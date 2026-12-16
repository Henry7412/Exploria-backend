import { CoinTypesEnum } from '@/Shared/Domain/Enums/coinTypes.enum';

/** Quién realiza una acción (auditoría). */
export interface Actor {
  names: string;
  lastNames: string;
  picture: string;
}

export interface PackageProps {
  id?: string;
  name: string;
  credits: number;
  amount: number;
  coin: CoinTypesEnum;
  active: boolean;
  disable: boolean;
  createdAt: Date;
  updatedAt: Date | null;
  deletedAt: Date | null;
  createdBy: Actor | null;
  updatedBy: Actor | null;
  deletedBy: Actor | null;
}

export interface PackageData {
  name: string;
  credits: number;
  amount: number;
  coin: CoinTypesEnum;
}

/** Paquete de créditos que se puede comprar. */
export class PackageEntity {
  private constructor(private props: PackageProps) {}

  static create(data: PackageData, actor: Actor): PackageEntity {
    return new PackageEntity({
      ...data,
      active: true,
      disable: false,
      createdAt: new Date(),
      updatedAt: null,
      deletedAt: null,
      createdBy: actor,
      updatedBy: null,
      deletedBy: null,
    });
  }

  /** Reconstruye una entidad ya persistida. */
  static restore(props: PackageProps): PackageEntity {
    return new PackageEntity({ ...props });
  }

  update(data: PackageData, actor: Actor): void {
    this.props.name = data.name;
    this.props.credits = data.credits;
    this.props.amount = data.amount;
    this.props.coin = data.coin;
    this.touch(actor);
  }

  setDisabled(disabled: boolean, actor: Actor): void {
    this.props.disable = disabled;
    this.touch(actor);
  }

  /** Borrado lógico. */
  softDelete(actor: Actor): void {
    this.props.active = false;
    this.props.deletedAt = new Date();
    this.props.deletedBy = actor;
  }

  /** Un paquete se puede ofrecer si está activo y no deshabilitado. */
  get isAvailable(): boolean {
    return this.props.active && !this.props.disable && !this.props.deletedAt;
  }

  private touch(actor: Actor): void {
    this.props.updatedAt = new Date();
    this.props.updatedBy = actor;
  }

  get id(): string | undefined {
    return this.props.id;
  }
  get name(): string {
    return this.props.name;
  }
  get credits(): number {
    return this.props.credits;
  }
  get amount(): number {
    return this.props.amount;
  }
  get coin(): CoinTypesEnum {
    return this.props.coin;
  }
  get active(): boolean {
    return this.props.active;
  }
  get disable(): boolean {
    return this.props.disable;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get createdBy(): Actor | null {
    return this.props.createdBy;
  }
  get updatedBy(): Actor | null {
    return this.props.updatedBy;
  }

  /** Copia de las propiedades, para que el adaptador de persistencia las guarde. */
  toProps(): PackageProps {
    return { ...this.props };
  }
}
