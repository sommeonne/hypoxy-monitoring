import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DEMO_GROUPS, DEMO_PATIENTS, DEMO_USERS, isDemoMode } from '@hypoxy/contracts';
import { Patient } from '../patients/patient.entity';
import { Group } from '../groups/group.entity';

/** Seeds the demo groups and patients when DEMO_MODE=true. Safe to run on every start. */
@Injectable()
export class DemoSeeder implements OnApplicationBootstrap {
  private readonly logger = new Logger(DemoSeeder.name);

  constructor(
    private readonly config: ConfigService,
    @InjectRepository(Patient) private readonly patients: Repository<Patient>,
    @InjectRepository(Group) private readonly groups: Repository<Group>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (!isDemoMode({ DEMO_MODE: this.config.get<string>('DEMO_MODE') })) return;
    for (const group of DEMO_GROUPS) {
      const exists = await this.groups.exists({
        where: [{ id: group.id }, { number: group.number }],
      });
      if (!exists) await this.groups.save(this.groups.create({ ...group }));
    }
    for (const patient of DEMO_PATIENTS) {
      const exists = await this.patients.exists({ where: { id: patient.id }, withDeleted: true });
      if (exists) continue;
      await this.patients.save(
        this.patients.create({
          ...patient,
          patronymic: patient.patronymic ?? null,
          groupId: patient.groupId ?? null,
          baselineHeartRate: patient.baselineHeartRate ?? null,
          baselineRespiratoryRate: patient.baselineRespiratoryRate ?? null,
          baselineTidalVolume: patient.baselineTidalVolume ?? null,
          doctorId: DEMO_USERS.doctor.id,
        }),
      );
    }
    this.logger.log('Demo patients are ready');
  }
}
