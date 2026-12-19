import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { Specialization } from './specialization.entity';

@Injectable()
export class SpecializationsService {
  constructor(
    @InjectRepository(Specialization) private readonly repo: Repository<Specialization>,
  ) {}

  findAll(): Promise<Specialization[]> {
    return this.repo.find({ order: { name: 'ASC' } });
  }

  async findOne(id: string): Promise<Specialization> {
    const specialization = await this.repo.findOne({ where: { id } });
    if (!specialization) throw new NotFoundException('Specialization not found');
    return specialization;
  }

  async create(name: string): Promise<Specialization> {
    const trimmed = name.trim();
    const existing = await this.repo.findOne({ where: { name: ILike(trimmed) } });
    if (existing) throw new ConflictException(`Specialization "${trimmed}" already exists`);
    return this.repo.save(this.repo.create({ name: trimmed }));
  }

  async remove(id: string): Promise<void> {
    await this.repo.remove(await this.findOne(id));
  }
}
