import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { isUniqueViolation } from '../../common/database-errors';
import { buildPage, Page } from '../../common/pagination';
import { rejectNullFields } from '../../common/patch-fields';
import { roundKg } from '../../common/rounding';
import { CreateFurnaceDto, FurnaceQueryDto, UpdateFurnaceDto } from './dto/furnace.dto';
import { Furnace } from './entities/furnace.entity';

export interface FurnaceResponse {
  id: string;
  name: string;
  code: string;
  nominalCapacityKg: number;
  description: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class FurnacesService {
  constructor(
    @InjectRepository(Furnace)
    private readonly furnaces: Repository<Furnace>,
  ) {}

  async create(dto: CreateFurnaceDto): Promise<FurnaceResponse> {
    const furnace = this.furnaces.create({
      name: dto.name,
      code: dto.code,
      nominalCapacityKg: roundKg(dto.nominalCapacityKg),
      description: dto.description?.trim() || null,
      isActive: dto.isActive ?? true,
    });

    try {
      await this.furnaces.save(furnace);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          statusCode: 409,
          code: 'FURNACE_CODE_TAKEN',
          message: `Furnace code '${dto.code}' is already in use`,
        });
      }
      throw error;
    }

    return this.toResponse(furnace);
  }

  async findAll(query: FurnaceQueryDto): Promise<Page<FurnaceResponse>> {
    const qb = this.furnaces.createQueryBuilder('furnace');

    if (query.isActive !== undefined) {
      qb.andWhere('furnace.is_active = :isActive', { isActive: query.isActive });
    }
    if (query.search) {
      qb.andWhere('(furnace.name ILIKE :search OR furnace.code ILIKE :search)', {
        search: `%${query.search}%`,
      });
    }

    const [items, total] = await qb
      .orderBy('furnace.name', 'ASC')
      .addOrderBy('furnace.code', 'ASC')
      .skip(query.skip)
      .take(query.limit)
      .getManyAndCount();

    return buildPage(items.map((item) => this.toResponse(item)), total, query.page, query.limit);
  }

  async findOne(id: string): Promise<FurnaceResponse> {
    return this.toResponse(await this.getFurnaceOrFail(id));
  }

  async getFurnaceOrFail(id: string): Promise<Furnace> {
    const furnace = await this.furnaces.findOne({ where: { id } });
    if (!furnace) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'FURNACE_NOT_FOUND',
        message: `Furnace '${id}' was not found`,
      });
    }
    return furnace;
  }

  async update(id: string, dto: UpdateFurnaceDto): Promise<FurnaceResponse> {
    const furnace = await this.getFurnaceOrFail(id);

    rejectNullFields(dto, ['name', 'code', 'nominalCapacityKg', 'isActive']);

    if (dto.name !== undefined) furnace.name = dto.name;
    if (dto.code !== undefined) furnace.code = dto.code;
    if (dto.nominalCapacityKg !== undefined) {
      furnace.nominalCapacityKg = roundKg(dto.nominalCapacityKg);
    }
    // description is nullable: null clears it, like an empty string.
    if (dto.description !== undefined) furnace.description = dto.description?.trim() || null;
    if (dto.isActive !== undefined) furnace.isActive = dto.isActive;

    try {
      await this.furnaces.save(furnace);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          statusCode: 409,
          code: 'FURNACE_CODE_TAKEN',
          message: `Furnace code '${dto.code}' is already in use`,
        });
      }
      throw error;
    }

    return this.toResponse(furnace);
  }

  /** Furnaces are never hard-deleted: future melting records must keep referencing them. */
  async deactivate(id: string): Promise<FurnaceResponse> {
    const furnace = await this.getFurnaceOrFail(id);
    if (furnace.isActive) {
      furnace.isActive = false;
      await this.furnaces.save(furnace);
    }
    return this.toResponse(furnace);
  }

  toResponse(furnace: Furnace): FurnaceResponse {
    return {
      id: furnace.id,
      name: furnace.name,
      code: furnace.code,
      nominalCapacityKg: furnace.nominalCapacityKg,
      description: furnace.description,
      isActive: furnace.isActive,
      createdAt: furnace.createdAt,
      updatedAt: furnace.updatedAt,
    };
  }
}
