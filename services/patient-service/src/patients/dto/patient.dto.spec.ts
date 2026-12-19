import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PatientInputDto, isFutureDate } from './patient.dto';

const valid = {
  cardNumber: ' HX-1 ',
  firstName: 'Taras',
  lastName: 'Melnyk',
  patronymic: '',
  dateOfBirth: '1990-01-01',
  gender: 'Male',
  height: 180,
  weight: 80,
  address: 'Kyiv',
  phone: '+380 50 111 22 33',
  email: ' Taras@Example.com ',
};

async function errorsFor(body: object): Promise<string[]> {
  const errors = await validate(plainToInstance(PatientInputDto, body));
  return errors.map((error) => error.property);
}

describe('PatientInputDto', () => {
  it('accepts a valid patient and normalizes text', async () => {
    const dto = plainToInstance(PatientInputDto, valid);
    expect(await validate(dto)).toEqual([]);
    expect(dto).toMatchObject({ cardNumber: 'HX-1', email: 'taras@example.com', patronymic: null });
  });

  it('rejects values outside the shared limits', async () => {
    expect(await errorsFor({ ...valid, height: 20, baselineHeartRate: 400 })).toEqual([
      'height',
      'baselineHeartRate',
    ]);
  });

  it('rejects a date of birth in the future', async () => {
    expect(await errorsFor({ ...valid, dateOfBirth: '2999-01-01' })).toEqual(['dateOfBirth']);
  });

  it('compares dates by calendar day', () => {
    const today = new Date('2026-12-19T23:00:00Z');
    expect(isFutureDate('2026-12-19', today)).toBe(false);
    expect(isFutureDate('2026-12-20', today)).toBe(true);
  });
});
