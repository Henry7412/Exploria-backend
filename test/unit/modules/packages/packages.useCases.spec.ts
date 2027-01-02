import { CreatePackageUseCase } from '@/modules/packages/application/useCases/createPackage.useCase';
import { DeletePackageUseCase } from '@/modules/packages/application/useCases/deletePackage.useCase';
import { DisablePackageUseCase } from '@/modules/packages/application/useCases/disablePackage.useCase';
import { GetPackageDetailUseCase } from '@/modules/packages/application/useCases/getPackageDetail.useCase';
import { ListAvailablePackagesUseCase } from '@/modules/packages/application/useCases/listAvailablePackages.useCase';
import { ListPackagesPagedUseCase } from '@/modules/packages/application/useCases/listPackagesPaged.useCase';
import { ListPublicPackagesUseCase } from '@/modules/packages/application/useCases/listPublicPackages.useCase';
import { UpdatePackageUseCase } from '@/modules/packages/application/useCases/updatePackage.useCase';
import {
  Actor,
  PackageData,
  PackageEntity,
} from '@/modules/packages/domain/entities/package.entity';
import { PackageNotFoundError } from '@/modules/packages/domain/errors/packageNotFound.error';
import {
  PackagesRepositoryPort,
  PagedPackages,
} from '@/modules/packages/domain/ports/packagesRepository.port';
import { CoinTypesEnum } from '@/Shared/Domain/Enums/coinTypes.enum';

/** Repositorio en memoria: prueba la lógica sin tocar Mongo. */
class InMemoryPackagesRepository implements PackagesRepositoryPort {
  private seq = 0;
  readonly store = new Map<string, PackageEntity>();

  save(pkg: PackageEntity): Promise<PackageEntity> {
    const props = pkg.toProps();
    const id = props.id ?? `id${++this.seq}`;
    const saved = PackageEntity.restore({ ...props, id });
    this.store.set(id, saved);
    return Promise.resolve(saved);
  }

  findActiveById(id: string): Promise<PackageEntity | null> {
    const pkg = this.store.get(id);
    return Promise.resolve(pkg?.active ? pkg : null);
  }

  findAvailable(): Promise<PackageEntity[]> {
    return Promise.resolve(
      [...this.store.values()].filter((p) => p.isAvailable),
    );
  }

  findAllActive(): Promise<PackageEntity[]> {
    return Promise.resolve([...this.store.values()].filter((p) => p.active));
  }

  findActivePaged(page: number, pageSize: number): Promise<PagedPackages> {
    const all = [...this.store.values()].filter((p) => p.active);
    const items = all.slice((page - 1) * pageSize, page * pageSize);
    return Promise.resolve({ items, total: all.length });
  }
}

const actor: Actor = { names: 'Ana', lastNames: 'Perez', picture: '' };
const data = (over: Partial<PackageData> = {}): PackageData => ({
  name: 'EXPLORER',
  credits: 125,
  amount: 10,
  coin: CoinTypesEnum.PEN,
  ...over,
});

describe('packages use cases', () => {
  let repo: InMemoryPackagesRepository;

  beforeEach(() => {
    repo = new InMemoryPackagesRepository();
  });

  const seed = async (over: Partial<PackageData> = {}) => {
    await new CreatePackageUseCase(repo).execute(data(over), actor);
    const lastId = [...repo.store.keys()].pop();
    if (!lastId) throw new Error('Expected seeded package id');
    return lastId;
  };

  it('crea un paquete activo, habilitado y auditado', async () => {
    const id = await seed();
    const pkg = await repo.findActiveById(id);
    if (!pkg) throw new Error('Expected created package');

    expect(pkg.name).toBe('EXPLORER');
    expect(pkg.active).toBe(true);
    expect(pkg.disable).toBe(false);
    expect(pkg.createdBy).toEqual(actor);
  });

  it('actualiza los datos y registra quién lo hizo', async () => {
    const id = await seed();
    const editor: Actor = { names: 'Luis', lastNames: 'Diaz', picture: '' };

    await new UpdatePackageUseCase(repo).execute(
      id,
      data({ name: 'PRO', credits: 500 }),
      editor,
    );

    const pkg = await repo.findActiveById(id);
    if (!pkg) throw new Error('Expected updated package');
    expect(pkg.name).toBe('PRO');
    expect(pkg.credits).toBe(500);
    expect(pkg.updatedBy).toEqual(editor);
  });

  it('actualizar un paquete inexistente lanza PackageNotFoundError', async () => {
    await expect(
      new UpdatePackageUseCase(repo).execute('nope', data(), actor),
    ).rejects.toBeInstanceOf(PackageNotFoundError);
  });

  it('el borrado es lógico: deja de estar activo', async () => {
    const id = await seed();

    await new DeletePackageUseCase(repo).execute(id, actor);

    expect(await repo.findActiveById(id)).toBeNull();
    await expect(
      new DeletePackageUseCase(repo).execute(id, actor),
    ).rejects.toBeInstanceOf(PackageNotFoundError);
  });

  it('deshabilitar lo saca de los paquetes ofertables pero no del catálogo', async () => {
    const id = await seed();

    await new DisablePackageUseCase(repo).execute(id, true, actor);

    expect(await new ListAvailablePackagesUseCase(repo).execute()).toHaveLength(
      0,
    );
    const publicList = await new ListPublicPackagesUseCase(repo).execute();
    expect(publicList).toHaveLength(1);
    expect(publicList[0].disable).toBe(true);
  });

  it('lista paginada devuelve items y totales', async () => {
    await seed({ name: 'A' });
    await seed({ name: 'B' });
    await seed({ name: 'C' });

    const result = await new ListPackagesPagedUseCase(repo).execute(2, 2);

    expect(result.items.map((i) => i.name)).toEqual(['C']);
    expect(result.pagination).toEqual({ page: 2, pageSize: 2, total: 3 });
  });

  it('el detalle expone _id y falla si no existe', async () => {
    const id = await seed();
    const detail = await new GetPackageDetailUseCase(repo).execute(id);

    expect(detail._id).toBe(id);
    expect(detail.credits).toBe(125);
    await expect(
      new GetPackageDetailUseCase(repo).execute('nope'),
    ).rejects.toBeInstanceOf(PackageNotFoundError);
  });
});
