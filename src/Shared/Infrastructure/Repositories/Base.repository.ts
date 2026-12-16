import {
  Document,
  FilterQuery,
  Model,
  ProjectionType,
  Types,
  UpdateQuery,
} from 'mongoose';

/**
 * Repositorio base para colecciones Mongo.
 *
 * Convención de borrado lógico:
 * - `findOne`, `findById` y `findAll` devuelven SOLO documentos con `active: true`.
 * - `find` NO filtra por `active`: el llamador decide el filtro completo.
 */
export abstract class BaseRepository<T extends Document> {
  protected constructor(private readonly model: Model<T>) {}

  async create(entity: Partial<T>): Promise<T> {
    const newEntity = new this.model(entity);
    return await newEntity.save();
  }

  async find(
    query: FilterQuery<T> = {},
    projection: ProjectionType<T> = {},
  ): Promise<T[] | null> {
    return await this.model.find(query, projection).exec();
  }

  async findOne(
    attributes: FilterQuery<T>,
    projection: ProjectionType<T> = {},
  ): Promise<T | null> {
    return await this.model
      .findOne({ ...attributes, active: true } as FilterQuery<T>, projection)
      .exec();
  }

  async findById(id: Types.ObjectId | string): Promise<T | null> {
    return await this.model
      .findOne({ _id: id, active: true } as FilterQuery<T>)
      .exec();
  }

  async findAll(): Promise<T[]> {
    return await this.model.find({ active: true } as FilterQuery<T>).exec();
  }

  async update(
    id: Types.ObjectId,
    attributes: UpdateQuery<T>,
  ): Promise<T | null> {
    return await this.model
      .findByIdAndUpdate(id, attributes, { new: true })
      .exec();
  }

  async updateOne(
    filter: FilterQuery<T>,
    attributes: UpdateQuery<T>,
  ): Promise<T | null> {
    return await this.model
      .findOneAndUpdate(filter, attributes, { new: true })
      .exec();
  }

  async updateById(
    id: Types.ObjectId,
    attributes: UpdateQuery<T>['$set'],
  ): Promise<void> {
    await this.model.updateOne({ _id: id }, { $set: attributes }).exec();
  }
}
