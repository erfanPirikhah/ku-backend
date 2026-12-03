import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { isUniqueViolation } from '../../common/database-errors';
import { buildPage, Page } from '../../common/pagination';
import { rejectNullFields } from '../../common/patch-fields';
import {
  ChemicalElementQueryDto,
  CreateChemicalElementDto,
  UpdateChemicalElementDto,
} from './dto/chemical-element.dto';
import { ChemicalElement } from './entities/chemical-element.entity';

export interface ChemicalElementResponse {
  id: string;
  name: string;
  symbol: string;
  description: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class ChemicalElementsService {
  constructor(
    @InjectRepository(ChemicalElement)
    private readonly elements: Repository<ChemicalElement>,
  ) {}

  async create(dto: CreateChemicalElementDto): Promise<ChemicalElementResponse> {
    const element = this.elements.create({
      name: dto.name,
      symbol: dto.symbol,
      description: dto.description?.trim() || null,
      isActive: dto.isActive ?? true,
    });

    try {
      await this.elements.save(element);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          statusCode: 409,
          code: 'CHEMICAL_ELEMENT_SYMBOL_TAKEN',
          message: `Chemical element symbol '${dto.symbol}' is already in use`,
        });
      }
      throw error;
    }

    return this.toResponse(element);
  }

  async findAll(query: ChemicalElementQueryDto): Promise<Page<ChemicalElementResponse>> {
    const qb = this.elements.createQueryBuilder('element');

    if (query.isActive !== undefined) {
      qb.andWhere('element.is_active = :isActive', { isActive: query.isActive });
    }
    if (query.search) {
      qb.andWhere('(element.name ILIKE :search OR element.symbol ILIKE :search)', {
        search: `%${query.search}%`,
      });
    }

    const [items, total] = await qb
      .orderBy('element.symbol', 'ASC')
      .skip(query.skip)
      .take(query.limit)
      .getManyAndCount();

    return buildPage(items.map((item) => this.toResponse(item)), total, query.page, query.limit);
  }

  async findOne(id: string): Promise<ChemicalElementResponse> {
    return this.toResponse(await this.getElementOrFail(id));
  }

  async getElementOrFail(id: string): Promise<ChemicalElement> {
    const element = await this.elements.findOne({ where: { id } });
    if (!element) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'CHEMICAL_ELEMENT_NOT_FOUND',
        message: `Chemical element '${id}' was not found`,
      });
    }
    return element;
  }

  async update(id: string, dto: UpdateChemicalElementDto): Promise<ChemicalElementResponse> {
    const element = await this.getElementOrFail(id);

    rejectNullFields(dto, ['name', 'symbol', 'isActive']);

    if (dto.name !== undefined) element.name = dto.name;
    if (dto.symbol !== undefined) element.symbol = dto.symbol;
    // description is nullable: null clears it, like an empty string.
    if (dto.description !== undefined) element.description = dto.description?.trim() || null;
    if (dto.isActive !== undefined) element.isActive = dto.isActive;

    try {
      await this.elements.save(element);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          statusCode: 409,
          code: 'CHEMICAL_ELEMENT_SYMBOL_TAKEN',
          message: `Chemical element symbol '${dto.symbol}' is already in use`,
        });
      }
      throw error;
    }

    return this.toResponse(element);
  }

  /** Elements are never hard-deleted: grade composition limits reference them. */
  async deactivate(id: string): Promise<ChemicalElementResponse> {
    const element = await this.getElementOrFail(id);
    if (element.isActive) {
      element.isActive = false;
      await this.elements.save(element);
    }
    return this.toResponse(element);
  }

  toResponse(element: ChemicalElement): ChemicalElementResponse {
    return {
      id: element.id,
      name: element.name,
      symbol: element.symbol,
      description: element.description,
      isActive: element.isActive,
      createdAt: element.createdAt,
      updatedAt: element.updatedAt,
    };
  }
}
