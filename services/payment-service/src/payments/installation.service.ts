import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Installation, INSTALLATION_ROW } from './installation.entity';

@Injectable()
export class InstallationService {
  private cached: string | null = null;

  constructor(@InjectRepository(Installation) private readonly repo: Repository<Installation>) {}

  async id(): Promise<string> {
    if (this.cached) return this.cached;
    await this.repo
      .createQueryBuilder()
      .insert()
      .values({ id: INSTALLATION_ROW, installationId: randomUUID() })
      .orIgnore()
      .execute();
    const row = await this.repo.findOneByOrFail({ id: INSTALLATION_ROW });
    this.cached = row.installationId;
    return row.installationId;
  }
}
