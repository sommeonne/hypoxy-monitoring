import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Group } from './group.entity';

@Injectable()
export class GroupsService {
  constructor(@InjectRepository(Group) private readonly repo: Repository<Group>) {}

  findAll(): Promise<Group[]> {
    return this.repo.find({ order: { number: 'ASC' } });
  }

  async findOne(id: string): Promise<Group> {
    const group = await this.repo.findOne({ where: { id } });
    if (!group) throw new NotFoundException('Group not found');
    return group;
  }

  async create(number: number): Promise<Group> {
    if (await this.repo.exists({ where: { number } })) {
      throw new ConflictException(`Group ${number} already exists`);
    }
    return this.repo.save(this.repo.create({ number }));
  }

  async remove(id: string): Promise<void> {
    await this.repo.remove(await this.findOne(id));
  }
}
