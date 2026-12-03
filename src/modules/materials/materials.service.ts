import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { isUniqueViolation } from '../../common/database-errors';
import { buildPage, Page } from '../../common/pagination';
import { rejectNullFields } from '../../common/patch-fields';
import {
  CreateRawMaterialDto,
  RawMaterialQueryDto,
  UpdateRawMaterialDto,
} from './dto/raw-material.dto';
import { RawMaterial } from './entities/raw-material.entity';
import { MaterialCategoriesService } from './material-categories.service';

export interface RawMaterialResponse {
  id: string;
  name: string;
  code: string;
  category: { id: string; name: string; code: string; isActive: boolean };
  description: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class MaterialsService {
  constructor(
    @InjectRepository(RawMaterial)
    private readonly materials: Repository<RawMaterial>,
    private readonly categories: MaterialCategoriesService,
  ) {}

  async create(dto: CreateRawMaterialDto): Promise<RawMaterialResponse> {
    const category = await this.categories.getActiveCategoryOrFail(dto.categoryId);

    const material = this.materials.create({
      name: dto.name,
      code: dto.code,
      categoryId: category.id,
      category,
      description: dto.description?.trim() || null,
      isActive: dto.isActive ?? true,
    });

    try {
      await this.materials.save(material);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          statusCode: 409,
          code: 'RAW_MATERIAL_CODE_TAKEN',
          message: `Raw material code '${dto.code}' is already in use`,
        });
      }
      throw error;
    }

    return this.toResponse(material);
  }

  async findAll(query: RawMaterialQueryDto): Promise<Page<RawMaterialResponse>> {
    const qb = this.materials.createQueryBuilder('material').innerJoinAndSelect('material.category', 'category');

    if (query.isActive !== undefined) {
      qb.andWhere('material.is_active = :isActive', { isActive: query.isActive });
    }
    if (query.categoryId) {
      qb.andWhere('material.category_id = :categoryId', { categoryId: query.categoryId });
    }
    if (query.search) {
      qb.andWhere('(material.name ILIKE :search OR material.code ILIKE :search)', {
        search: `%${query.search}%`,
      });
    }

    const [items, total] = await qb
      .orderBy('material.name', 'ASC')
      .skip(query.skip)
      .take(query.limit)
      .getManyAndCount();

    return buildPage(items.map((item) => this.toResponse(item)), total, query.page, query.limit);
  }

  async findOne(id: string): Promise<RawMaterialResponse> {
    return this.toResponse(await this.getMaterialOrFail(id));
  }

  /** Internal accessor used by the batch module; also validates existence. */
  async getMaterialOrFail(id: string): Promise<RawMaterial> {
    const material = await this.materials.findOne({ where: { id }, relations: { category: true } });
    if (!material) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'RAW_MATERIAL_NOT_FOUND',
        message: `Raw material '${id}' was not found`,
      });
    }
    return material;
  }

  async update(id: string, dto: UpdateRawMaterialDto): Promise<RawMaterialResponse> {
    const material = await this.getMaterialOrFail(id);

    rejectNullFields(dto, ['name', 'code', 'categoryId', 'isActive']);

    if (dto.name !== undefined) material.name = dto.name;
    if (dto.code !== undefined) material.code = dto.code;
    // description is nullable: null clears it, like an empty string.
    if (dto.description !== undefined) material.description = dto.description?.trim() || null;
    if (dto.isActive !== undefined) material.isActive = dto.isActive;
    if (dto.categoryId !== undefined && dto.categoryId !== material.categoryId) {
      const category = await this.categories.getActiveCategoryOrFail(dto.categoryId);
      material.categoryId = category.id;
      material.category = category;
    }

    try {
      await this.materials.save(material);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          statusCode: 409,
          code: 'RAW_MATERIAL_CODE_TAKEN',
          message: `Raw material code '${dto.code}' is already in use`,
        });
      }
      throw error;
    }

    return this.toResponse(material);
  }

  /** Materials are never hard-deleted so batch history stays referentially intact. */
  async deactivate(id: string): Promise<RawMaterialResponse> {
    const material = await this.getMaterialOrFail(id);
    if (material.isActive) {
      material.isActive = false;
      await this.materials.save(material);
    }
    return this.toResponse(material);
  }

  toResponse(material: RawMaterial): RawMaterialResponse {
    return {
      id: material.id,
      name: material.name,
      code: material.code,
      category: {
        id: material.category.id,
        name: material.category.name,
        code: material.category.code,
        isActive: material.category.isActive,
      },
      description: material.description,
      isActive: material.isActive,
      createdAt: material.createdAt,
      updatedAt: material.updatedAt,
    };
  }
}
