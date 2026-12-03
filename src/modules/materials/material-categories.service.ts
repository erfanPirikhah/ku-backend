import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { isUniqueViolation } from '../../common/database-errors';
import { buildPage, Page } from '../../common/pagination';
import { rejectNullFields } from '../../common/patch-fields';
import {
  CreateMaterialCategoryDto,
  MaterialCategoryQueryDto,
  UpdateMaterialCategoryDto,
} from './dto/material-category.dto';
import { MaterialCategory } from './entities/material-category.entity';

export interface MaterialCategoryResponse {
  id: string;
  name: string;
  code: string;
  description: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class MaterialCategoriesService {
  constructor(
    @InjectRepository(MaterialCategory)
    private readonly categories: Repository<MaterialCategory>,
  ) {}

  async create(dto: CreateMaterialCategoryDto): Promise<MaterialCategoryResponse> {
    const category = this.categories.create({
      name: dto.name,
      code: dto.code,
      description: dto.description?.trim() || null,
      isActive: dto.isActive ?? true,
    });

    try {
      await this.categories.save(category);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          statusCode: 409,
          code: 'MATERIAL_CATEGORY_CODE_TAKEN',
          message: `Material category code '${dto.code}' is already in use`,
        });
      }
      throw error;
    }

    return this.toResponse(category);
  }

  async findAll(query: MaterialCategoryQueryDto): Promise<Page<MaterialCategoryResponse>> {
    const qb = this.categories.createQueryBuilder('category');

    if (query.isActive !== undefined) {
      qb.andWhere('category.is_active = :isActive', { isActive: query.isActive });
    }
    if (query.search) {
      qb.andWhere('(category.name ILIKE :search OR category.code ILIKE :search)', {
        search: `%${query.search}%`,
      });
    }

    const [items, total] = await qb
      .orderBy('category.name', 'ASC')
      .skip(query.skip)
      .take(query.limit)
      .getManyAndCount();

    return buildPage(items.map((item) => this.toResponse(item)), total, query.page, query.limit);
  }

  async findOne(id: string): Promise<MaterialCategoryResponse> {
    return this.toResponse(await this.getCategoryOrFail(id));
  }

  /** Returns the entity and rejects inactive categories for write operations. */
  async getActiveCategoryOrFail(id: string): Promise<MaterialCategory> {
    const category = await this.getCategoryOrFail(id);
    if (!category.isActive) {
      throw new ConflictException({
        statusCode: 409,
        code: 'MATERIAL_CATEGORY_INACTIVE',
        message: `Material category '${category.code}' is inactive`,
      });
    }
    return category;
  }

  async update(id: string, dto: UpdateMaterialCategoryDto): Promise<MaterialCategoryResponse> {
    const category = await this.getCategoryOrFail(id);

    rejectNullFields(dto, ['name', 'code', 'isActive']);

    if (dto.name !== undefined) category.name = dto.name;
    if (dto.code !== undefined) category.code = dto.code;
    // description is nullable: null clears it, like an empty string.
    if (dto.description !== undefined) category.description = dto.description?.trim() || null;
    if (dto.isActive !== undefined) category.isActive = dto.isActive;

    try {
      await this.categories.save(category);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          statusCode: 409,
          code: 'MATERIAL_CATEGORY_CODE_TAKEN',
          message: `Material category code '${dto.code}' is already in use`,
        });
      }
      throw error;
    }

    return this.toResponse(category);
  }

  /** Categories are never hard-deleted: existing materials must keep their reference. */
  async deactivate(id: string): Promise<MaterialCategoryResponse> {
    const category = await this.getCategoryOrFail(id);
    if (category.isActive) {
      category.isActive = false;
      await this.categories.save(category);
    }
    return this.toResponse(category);
  }

  async getCategoryOrFail(id: string): Promise<MaterialCategory> {
    const category = await this.categories.findOne({ where: { id } });
    if (!category) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'MATERIAL_CATEGORY_NOT_FOUND',
        message: `Material category '${id}' was not found`,
      });
    }
    return category;
  }

  toResponse(category: MaterialCategory): MaterialCategoryResponse {
    return {
      id: category.id,
      name: category.name,
      code: category.code,
      description: category.description,
      isActive: category.isActive,
      createdAt: category.createdAt,
      updatedAt: category.updatedAt,
    };
  }
}
