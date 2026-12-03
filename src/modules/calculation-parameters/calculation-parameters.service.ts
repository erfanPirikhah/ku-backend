import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { isUniqueViolation } from '../../common/database-errors';
import { buildPage, Page } from '../../common/pagination';
import { rejectNullFields } from '../../common/patch-fields';
import { roundTo } from '../../common/rounding';
import { FurnacesService } from '../furnaces/furnaces.service';
import { GradesService } from '../grades/grades.service';
import {
  CalculationParameterQueryDto,
  CreateCalculationParameterDto,
  UpdateCalculationParameterDto,
} from './dto/calculation-parameter.dto';
import { CalculationParameter } from './entities/calculation-parameter.entity';

export interface CalculationParameterResponse {
  id: string;
  code: string;
  name: string;
  numericValue: number;
  unit: string | null;
  description: string | null;
  isActive: boolean;
  gradeId: string | null;
  grade: { id: string; name: string; code: string } | null;
  furnaceId: string | null;
  furnace: { id: string; name: string; code: string } | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Stored values use numeric(18,6). */
const roundValue = (value: number): number => roundTo(value, 6);

@Injectable()
export class CalculationParametersService {
  constructor(
    @InjectRepository(CalculationParameter)
    private readonly parameters: Repository<CalculationParameter>,
    private readonly grades: GradesService,
    private readonly furnaces: FurnacesService,
  ) {}

  async create(dto: CreateCalculationParameterDto): Promise<CalculationParameterResponse> {
    // References are validated before writing; a missing grade/furnace is a 404.
    const gradeId = dto.gradeId ?? null;
    const furnaceId = dto.furnaceId ?? null;
    if (gradeId) await this.grades.getGradeOrFail(gradeId);
    if (furnaceId) await this.furnaces.getFurnaceOrFail(furnaceId);

    const parameter = this.parameters.create({
      code: dto.code,
      name: dto.name,
      numericValue: roundValue(dto.numericValue),
      unit: dto.unit?.trim() || null,
      description: dto.description?.trim() || null,
      isActive: dto.isActive ?? true,
      gradeId,
      furnaceId,
    });

    try {
      await this.parameters.save(parameter);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          statusCode: 409,
          code: 'CALCULATION_PARAMETER_CODE_TAKEN',
          message: `Calculation parameter code '${dto.code}' is already defined for this grade/furnace scope`,
        });
      }
      throw error;
    }

    return this.findOne(parameter.id);
  }

  async findAll(query: CalculationParameterQueryDto): Promise<Page<CalculationParameterResponse>> {
    const qb = this.parameters
      .createQueryBuilder('parameter')
      .leftJoinAndSelect('parameter.grade', 'grade')
      .leftJoinAndSelect('parameter.furnace', 'furnace');

    if (query.isActive !== undefined) {
      qb.andWhere('parameter.is_active = :isActive', { isActive: query.isActive });
    }
    if (query.code) {
      qb.andWhere('parameter.code = :code', { code: query.code });
    }
    if (query.gradeId) {
      qb.andWhere('parameter.grade_id = :gradeId', { gradeId: query.gradeId });
    }
    if (query.furnaceId) {
      qb.andWhere('parameter.furnace_id = :furnaceId', { furnaceId: query.furnaceId });
    }
    if (query.search) {
      qb.andWhere('(parameter.code ILIKE :search OR parameter.name ILIKE :search)', {
        search: `%${query.search}%`,
      });
    }

    const [items, total] = await qb
      .orderBy('parameter.code', 'ASC')
      .addOrderBy('parameter.id', 'ASC')
      .skip(query.skip)
      .take(query.limit)
      .getManyAndCount();

    return buildPage(items.map((item) => this.toResponse(item)), total, query.page, query.limit);
  }

  async findOne(id: string): Promise<CalculationParameterResponse> {
    return this.toResponse(await this.getParameterOrFail(id));
  }

  async getParameterOrFail(id: string): Promise<CalculationParameter> {
    const parameter = await this.parameters.findOne({
      where: { id },
      relations: { grade: true, furnace: true },
    });
    if (!parameter) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'CALCULATION_PARAMETER_NOT_FOUND',
        message: `Calculation parameter '${id}' was not found`,
      });
    }
    return parameter;
  }

  async update(id: string, dto: UpdateCalculationParameterDto): Promise<CalculationParameterResponse> {
    const parameter = await this.getParameterOrFail(id);

    // numericValue, code, name and isActive are required columns; an explicit null
    // is rejected. gradeId/furnaceId/unit/description are nullable and null clears them.
    rejectNullFields(dto, ['code', 'name', 'numericValue', 'isActive']);

    if (dto.code !== undefined) parameter.code = dto.code;
    if (dto.name !== undefined) parameter.name = dto.name;
    if (dto.numericValue !== undefined) parameter.numericValue = roundValue(dto.numericValue);
    if (dto.unit !== undefined) parameter.unit = dto.unit?.trim() || null;
    if (dto.description !== undefined) parameter.description = dto.description?.trim() || null;
    if (dto.isActive !== undefined) parameter.isActive = dto.isActive;
    // The relations are loaded by getParameterOrFail: TypeORM derives the FK from the
    // relation object on save, so both must be updated together for null to clear it.
    if (dto.gradeId !== undefined) {
      if (dto.gradeId === null) {
        parameter.gradeId = null;
        parameter.grade = null;
      } else {
        const grade = await this.grades.getGradeOrFail(dto.gradeId);
        parameter.gradeId = grade.id;
        parameter.grade = grade;
      }
    }
    if (dto.furnaceId !== undefined) {
      if (dto.furnaceId === null) {
        parameter.furnaceId = null;
        parameter.furnace = null;
      } else {
        const furnace = await this.furnaces.getFurnaceOrFail(dto.furnaceId);
        parameter.furnaceId = furnace.id;
        parameter.furnace = furnace;
      }
    }

    try {
      await this.parameters.save(parameter);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          statusCode: 409,
          code: 'CALCULATION_PARAMETER_CODE_TAKEN',
          message: `Calculation parameter code '${parameter.code}' is already defined for this grade/furnace scope`,
        });
      }
      throw error;
    }

    return this.findOne(parameter.id);
  }

  /** Parameters are configuration records: deactivation keeps historical references intact. */
  async deactivate(id: string): Promise<CalculationParameterResponse> {
    const parameter = await this.getParameterOrFail(id);
    if (parameter.isActive) {
      parameter.isActive = false;
      await this.parameters.save(parameter);
    }
    return this.findOne(parameter.id);
  }

  toResponse(parameter: CalculationParameter): CalculationParameterResponse {
    return {
      id: parameter.id,
      code: parameter.code,
      name: parameter.name,
      numericValue: parameter.numericValue,
      unit: parameter.unit,
      description: parameter.description,
      isActive: parameter.isActive,
      gradeId: parameter.gradeId,
      grade: parameter.grade
        ? { id: parameter.grade.id, name: parameter.grade.name, code: parameter.grade.code }
        : null,
      furnaceId: parameter.furnaceId,
      furnace: parameter.furnace
        ? { id: parameter.furnace.id, name: parameter.furnace.name, code: parameter.furnace.code }
        : null,
      createdAt: parameter.createdAt,
      updatedAt: parameter.updatedAt,
    };
  }
}
