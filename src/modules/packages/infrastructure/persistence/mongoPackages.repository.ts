import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { PackageEntity } from '@/modules/packages/domain/entities/package.entity';
import { PackageNotFoundError } from '@/modules/packages/domain/errors/packageNotFound.error';
import {
  PackagesRepositoryPort,
  PagedPackages,
} from '@/modules/packages/domain/ports/packagesRepository.port';
import {
  PackageLean,
  toPackageEntity,
  toPackagePersistence,
} from '@/modules/packages/infrastructure/persistence/package.mapper';
import { PackagesDocument } from '@/modules/packages/infrastructure/persistence/packages.schema';

/** Adaptador de persistencia (MongoDB) del puerto `PackagesRepositoryPort`. */
@Injectable()
export class MongoPackagesRepository implements PackagesRepositoryPort {
  constructor(
    @InjectModel('Packages') private readonly model: Model<PackagesDocument>,
  ) {}

  async save(pkg: PackageEntity): Promise<PackageEntity> {
    const props = pkg.toProps();
    const data = toPackagePersistence(props);

    if (!props.id) {
      const created = await this.model.create(data);
      return toPackageEntity(created.toObject() as PackageLean);
    }

    const updated = await this.model
      .findByIdAndUpdate(props.id, { $set: data }, { new: true })
      .lean<PackageLean>()
      .exec();
    if (!updated) throw new PackageNotFoundError();

    return toPackageEntity(updated);
  }

  async findActiveById(id: string): Promise<PackageEntity | null> {
    if (!Types.ObjectId.isValid(id)) return null;

    const doc = await this.model
      .findOne({ _id: id, active: true })
      .lean<PackageLean>()
      .exec();

    return doc ? toPackageEntity(doc) : null;
  }

  async findAvailable(): Promise<PackageEntity[]> {
    const docs = await this.model
      .find({ active: true, deletedAt: null, disable: false })
      .lean<PackageLean[]>()
      .exec();

    return docs.map(toPackageEntity);
  }

  async findAllActive(): Promise<PackageEntity[]> {
    const docs = await this.model
      .find({ active: true })
      .lean<PackageLean[]>()
      .exec();

    return docs.map(toPackageEntity);
  }

  async findActivePaged(
    page: number,
    pageSize: number,
  ): Promise<PagedPackages> {
    const filter = { active: true };

    const [docs, total] = await Promise.all([
      this.model
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean<PackageLean[]>()
        .exec(),
      this.model.countDocuments(filter).exec(),
    ]);

    return { items: docs.map(toPackageEntity), total };
  }
}
