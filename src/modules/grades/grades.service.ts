import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { isUniqueViolation } from '../../common/database-errors';
import { buildPage, Page } from '../../common/pagination';
import { rejectNullFields } from '../../common/patch-fields';
import { CreateGradeDto, GradeQueryDto, UpdateGradeDto } from './dto/grade.dto';
import { Grade } from './entities/grade.entity';
import {
  gradeElementLimitToResponse,
  GradeElementLimitResponse,
} from './grade-element-limit-response';

export interface GradeSummaryResponse {
  id: string;
  name: string;
  code: string;
  description: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface GradeResponse extends GradeSummaryResponse {
  /** Configured limits only; an element without an entry here is unconfigured. */
  compositionLimits: GradeElementLimitResponse[];
}

@Injectable()
export class GradesService {
  constructor(
    @InjectRepository(Grade)
    private readonly grades: Repository<Grade>,
  ) {}

  async create(dto: CreateGradeDto): Promise<GradeResponse> {
    const grade = this.grades.create({
      name: dto.name,
      code: dto.code,
      description: dto.description?.trim() || null,
      isActive: dto.isActive ?? true,
    });

    try {
      await this.grades.save(grade);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          statusCode: 409,
          code: 'GRADE_CODE_TAKEN',
          message: `Grade code '${dto.code}' is already in use`,
        });
      }
      throw error;
    }

    return this.findOne(grade.id);
  }

  async findAll(query: GradeQueryDto): Promise<Page<GradeSummaryResponse>> {
    const qb = this.grades.createQueryBuilder('grade');

    if (query.isActive !== undefined) {
      qb.andWhere('grade.is_active = :isActive', { isActive: query.isActive });
    }
    if (query.search) {
      qb.andWhere('(grade.name ILIKE :search OR grade.code ILIKE :search)', {
        search: `%${query.search}%`,
      });
    }

    const [items, total] = await qb
      .orderBy('grade.code', 'ASC')
      .skip(query.skip)
      .take(query.limit)
      .getManyAndCount();

    return buildPage(items.map((item) => this.toSummary(item)), total, query.page, query.limit);
  }

  async findOne(id: string): Promise<GradeResponse> {
    return this.toResponse(await this.getGradeOrFail(id));
  }

  async getGradeOrFail(id: string): Promise<Grade> {
    const grade = await this.grades
      .createQueryBuilder('grade')
      .leftJoinAndSelect('grade.compositionLimits', 'limit')
      .leftJoinAndSelect('limit.element', 'element')
      .where('grade.id = :id', { id })
      .orderBy('element.symbol', 'ASC')
      .getOne();

    if (!grade) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'GRADE_NOT_FOUND',
        message: `Grade '${id}' was not found`,
      });
    }
    return grade;
  }

  async update(id: string, dto: UpdateGradeDto): Promise<GradeResponse> {
    const grade = await this.getGradeOrFail(id);

    rejectNullFields(dto, ['name', 'code', 'isActive']);

    if (dto.name !== undefined) grade.name = dto.name;
    if (dto.code !== undefined) grade.code = dto.code;
    // description is nullable: null clears it, like an empty string.
    if (dto.description !== undefined) grade.description = dto.description?.trim() || null;
    if (dto.isActive !== undefined) grade.isActive = dto.isActive;

    try {
      await this.grades.save(grade);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          statusCode: 409,
          code: 'GRADE_CODE_TAKEN',
          message: `Grade code '${dto.code}' is already in use`,
        });
      }
      throw error;
    }

    return this.findOne(grade.id);
  }

  /** Grades are never hard-deleted: composition limits and future melts reference them. */
  async deactivate(id: string): Promise<GradeResponse> {
    const grade = await this.getGradeOrFail(id);
    if (grade.isActive) {
      grade.isActive = false;
      await this.grades.save(grade);
    }
    return this.findOne(grade.id);
  }

  toSummary(grade: Grade): GradeSummaryResponse {
    return {
      id: grade.id,
      name: grade.name,
      code: grade.code,
      description: grade.description,
      isActive: grade.isActive,
      createdAt: grade.createdAt,
      updatedAt: grade.updatedAt,
    };
  }

  toResponse(grade: Grade): GradeResponse {
    return {
      ...this.toSummary(grade),
      compositionLimits: (grade.compositionLimits ?? []).map((limit) =>
        gradeElementLimitToResponse(limit),
      ),
    };
  }
}
