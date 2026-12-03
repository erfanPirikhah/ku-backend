import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { isUniqueViolation } from '../../common/database-errors';
import { ChemicalElementsService } from '../chemical-elements/chemical-elements.service';
import { validateCompositionLimits } from './composition-limits';
import {
  CreateGradeElementLimitDto,
  UpdateGradeElementLimitDto,
} from './dto/grade-element-limit.dto';
import { GradeElementLimit } from './entities/grade-element-limit.entity';
import {
  gradeElementLimitToResponse,
  GradeElementLimitResponse,
  normalizePercentage as normalize,
} from './grade-element-limit-response';
import { GradesService } from './grades.service';

@Injectable()
export class GradeElementLimitsService {
  constructor(
    @InjectRepository(GradeElementLimit)
    private readonly limits: Repository<GradeElementLimit>,
    private readonly grades: GradesService,
    private readonly elements: ChemicalElementsService,
  ) {}

  async create(gradeId: string, dto: CreateGradeElementLimitDto): Promise<GradeElementLimitResponse> {
    const grade = await this.grades.getGradeOrFail(gradeId);
    const element = await this.elements.getElementOrFail(dto.chemicalElementId);

    const minimumPercentage = normalize(dto.minimumPercentage);
    const maximumPercentage = normalize(dto.maximumPercentage);
    const targetPercentage = normalize(dto.targetPercentage);
    validateCompositionLimits({ minimumPercentage, maximumPercentage, targetPercentage });

    const limit = this.limits.create({
      gradeId: grade.id,
      chemicalElementId: element.id,
      element,
      minimumPercentage,
      maximumPercentage,
      targetPercentage,
      notes: dto.notes?.trim() || null,
    });

    try {
      await this.limits.save(limit);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          statusCode: 409,
          code: 'GRADE_ELEMENT_LIMIT_EXISTS',
          message: `Grade '${grade.code}' already has a composition limit for element '${element.symbol}'`,
        });
      }
      throw error;
    }

    return this.findOne(gradeId, limit.id);
  }

  async findAll(gradeId: string): Promise<GradeElementLimitResponse[]> {
    await this.grades.getGradeOrFail(gradeId);

    const items = await this.limits
      .createQueryBuilder('limit')
      .innerJoinAndSelect('limit.element', 'element')
      .where('limit.grade_id = :gradeId', { gradeId })
      .orderBy('element.symbol', 'ASC')
      .getMany();

    return items.map((item) => gradeElementLimitToResponse(item));
  }

  async findOne(gradeId: string, id: string): Promise<GradeElementLimitResponse> {
    return gradeElementLimitToResponse(await this.getLimitOrFail(gradeId, id));
  }

  async update(
    gradeId: string,
    id: string,
    dto: UpdateGradeElementLimitDto,
  ): Promise<GradeElementLimitResponse> {
    const limit = await this.getLimitOrFail(gradeId, id);

    // `null` explicitly clears a limit; an omitted field keeps the current value.
    if (dto.minimumPercentage !== undefined) {
      limit.minimumPercentage = normalize(dto.minimumPercentage);
    }
    if (dto.maximumPercentage !== undefined) {
      limit.maximumPercentage = normalize(dto.maximumPercentage);
    }
    if (dto.targetPercentage !== undefined) {
      limit.targetPercentage = normalize(dto.targetPercentage);
    }
    if (dto.notes !== undefined) limit.notes = dto.notes?.trim() || null;

    validateCompositionLimits({
      minimumPercentage: limit.minimumPercentage,
      maximumPercentage: limit.maximumPercentage,
      targetPercentage: limit.targetPercentage,
    });

    await this.limits.save(limit);
    return this.findOne(gradeId, limit.id);
  }

  /** Removes the configuration row: the element becomes unconfigured again. */
  async remove(gradeId: string, id: string): Promise<{ id: string; deleted: true }> {
    const limit = await this.getLimitOrFail(gradeId, id);
    await this.limits.remove(limit);
    return { id, deleted: true };
  }

  async getLimitOrFail(gradeId: string, id: string): Promise<GradeElementLimit> {
    await this.grades.getGradeOrFail(gradeId);

    const limit = await this.limits.findOne({
      where: { id, gradeId },
      relations: { element: true },
    });
    if (!limit) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'GRADE_ELEMENT_LIMIT_NOT_FOUND',
        message: `Composition limit '${id}' was not found for grade '${gradeId}'`,
      });
    }
    return limit;
  }
}
