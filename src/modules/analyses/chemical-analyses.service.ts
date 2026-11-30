import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { buildPage, Page } from '../../common/pagination';
import { BatchesService } from '../batches/batches.service';
import { normalizeElementSymbol, normalizePercentage } from './analysis-value';
import {
  ChemicalAnalysisQueryDto,
  CreateChemicalAnalysisDto,
} from './dto/chemical-analysis.dto';
import { ChemicalAnalysis } from './entities/chemical-analysis.entity';
import { ChemicalAnalysisSource } from './enums/analysis-source.enum';
import { AnalysisValidity } from './enums/analysis-validity.enum';

export interface ChemicalAnalysisResponse {
  id: string;
  batchId: string;
  elementSymbol: string;
  percentage: number;
  analysisDate: string;
  source: ChemicalAnalysisSource;
  validityStatus: AnalysisValidity;
  notes: string | null;
  createdAt: Date;
}

@Injectable()
export class ChemicalAnalysesService {
  constructor(
    @InjectRepository(ChemicalAnalysis)
    private readonly analyses: Repository<ChemicalAnalysis>,
    private readonly batches: BatchesService,
  ) {}

  /** Records are append-only; the validity status must be supplied by the client. */
  async create(batchId: string, dto: CreateChemicalAnalysisDto): Promise<ChemicalAnalysisResponse> {
    await this.batches.getBatchOrFail(batchId);

    const analysis = this.analyses.create({
      batchId,
      elementSymbol: normalizeElementSymbol(dto.elementSymbol),
      percentage: normalizePercentage(dto.percentage),
      analysisDate: dto.analysisDate,
      source: dto.source,
      validityStatus: dto.validityStatus,
      notes: dto.notes?.trim() || null,
    });

    await this.analyses.save(analysis);
    return this.toResponse(analysis);
  }

  async findAllForBatch(
    batchId: string,
    query: ChemicalAnalysisQueryDto,
  ): Promise<Page<ChemicalAnalysisResponse>> {
    await this.batches.getBatchOrFail(batchId);

    const qb = this.analyses
      .createQueryBuilder('analysis')
      .where('analysis.batch_id = :batchId', { batchId });

    if (query.elementSymbol) {
      qb.andWhere('analysis.element_symbol = :elementSymbol', {
        elementSymbol: query.elementSymbol,
      });
    }
    if (query.validityStatus) {
      qb.andWhere('analysis.validity_status = :validityStatus', {
        validityStatus: query.validityStatus,
      });
    }
    if (query.source) {
      qb.andWhere('analysis.source = :source', { source: query.source });
    }

    const [items, total] = await qb
      .orderBy('analysis.analysis_date', 'DESC')
      .addOrderBy('analysis.created_at', 'DESC')
      .skip(query.skip)
      .take(query.limit)
      .getManyAndCount();

    return buildPage(items.map((item) => this.toResponse(item)), total, query.page, query.limit);
  }

  async findOne(id: string): Promise<ChemicalAnalysisResponse> {
    const analysis = await this.analyses.findOne({ where: { id } });
    if (!analysis) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'CHEMICAL_ANALYSIS_NOT_FOUND',
        message: `Chemical analysis '${id}' was not found`,
      });
    }
    return this.toResponse(analysis);
  }

  toResponse(analysis: ChemicalAnalysis): ChemicalAnalysisResponse {
    return {
      id: analysis.id,
      batchId: analysis.batchId,
      elementSymbol: analysis.elementSymbol,
      percentage: analysis.percentage,
      analysisDate: analysis.analysisDate,
      source: analysis.source,
      validityStatus: analysis.validityStatus,
      notes: analysis.notes,
      createdAt: analysis.createdAt,
    };
  }
}
