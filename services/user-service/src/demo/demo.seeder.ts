import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  DEMO_PATIENTS,
  DEMO_SPECIALIZATION,
  DEMO_USERS,
  UserRole,
  isDemoMode,
} from '@hypoxy/contracts';
import { User } from '../users/user.entity';
import { Specialization } from '../specializations/specialization.entity';

/** Seeds the demo accounts when DEMO_MODE=true. Safe to run on every start. */
@Injectable()
export class DemoSeeder implements OnApplicationBootstrap {
  private readonly logger = new Logger(DemoSeeder.name);

  constructor(
    private readonly config: ConfigService,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Specialization) private readonly specializations: Repository<Specialization>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (!isDemoMode({ DEMO_MODE: this.config.get<string>('DEMO_MODE') })) return;

    const specialization =
      (await this.specializations.findOne({ where: { id: DEMO_SPECIALIZATION.id } })) ??
      (await this.specializations.save(this.specializations.create({ ...DEMO_SPECIALIZATION })));

    await this.upsert({
      ...DEMO_USERS.admin,
      role: UserRole.Admin,
      patientId: null,
      specialization: null,
    });
    await this.upsert({
      ...DEMO_USERS.doctor,
      role: UserRole.Doctor,
      patientId: null,
      specialization,
    });

    for (const [index, patient] of DEMO_PATIENTS.entries()) {
      await this.upsert({
        id: index === 0 ? DEMO_USERS.patient.id : undefined,
        email: patient.email,
        firstName: patient.firstName,
        lastName: patient.lastName,
        role: UserRole.Patient,
        patientId: patient.id,
        specialization: null,
      });
    }
    this.logger.log('Demo accounts are ready');
  }

  private async upsert(data: Partial<User> & Pick<User, 'email' | 'role'>): Promise<void> {
    const existing =
      (data.id ? await this.users.findOne({ where: { id: data.id } }) : null) ??
      (await this.users.findOne({ where: { email: data.email } }));
    if (existing) return;
    await this.users.save(this.users.create(data));
  }
}
