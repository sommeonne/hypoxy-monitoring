import { GENDERS, type GroupDto, type PatientDto } from '@hypoxy/contracts';
import { z } from 'zod';
import { isoDateTime, uuid } from './common';
import { contract } from './contract';

export const groupSchema = contract<GroupDto>()(
  z.strictObject({ id: uuid, number: z.number().int().min(1).max(999), createdAt: isoDateTime }),
);
export const groupsSchema = z.array(groupSchema);

export const patientSchema = contract<PatientDto>()(
  z.strictObject({
    id: uuid,
    cardNumber: z.string(),
    firstName: z.string(),
    lastName: z.string(),
    patronymic: z.string().nullable(),
    dateOfBirth: z.iso.date(),
    gender: z.enum(GENDERS),
    groupId: uuid.nullable(),
    group: groupSchema.nullable(),
    height: z.number(),
    weight: z.number(),
    address: z.string(),
    phone: z.string(),
    email: z.email(),
    baselineHeartRate: z.number().nullable(),
    baselineRespiratoryRate: z.number().nullable(),
    baselineTidalVolume: z.number().nullable(),
    doctorId: uuid,
    createdAt: isoDateTime,
    updatedAt: isoDateTime,
  }),
);
export const patientsSchema = z.array(patientSchema);
