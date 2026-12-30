import { PackageEntity } from '@/modules/packages/domain/entities/package.entity';

export const PACKAGES_REPOSITORY = Symbol('PACKAGES_REPOSITORY');

export interface PagedPackages {
  items: PackageEntity[];
  total: number;
}

/**
 * Puerto de salida: lo que el negocio necesita de la persistencia.
 * La implementación (Mongo) vive en `infrastructure/persistence`.
 */
export interface PackagesRepositoryPort {
  /** Inserta (sin id) o actualiza (con id) y devuelve la entidad guardada. */
  save(pkg: PackageEntity): Promise<PackageEntity>;

  /** Paquete activo por id; `null` si no existe, está borrado o el id es inválido. */
  findActiveById(id: string): Promise<PackageEntity | null>;

  /** Paquetes activos, no borrados y no deshabilitados (ofertables). */
  findAvailable(): Promise<PackageEntity[]>;

  /** Todos los paquetes activos (incluye los deshabilitados). */
  findAllActive(): Promise<PackageEntity[]>;

  /** Paquetes activos paginados, del más reciente al más antiguo. */
  findActivePaged(page: number, pageSize: number): Promise<PagedPackages>;
}
