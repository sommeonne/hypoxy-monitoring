import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateSpecializationDto } from './specializations.controller';

async function problems(body: object): Promise<string[]> {
  const errors = await validate(plainToInstance(CreateSpecializationDto, body));
  return errors.map((error) => error.property);
}

describe('CreateSpecializationDto', () => {
  it('trims the name before the checks, so spaces only are refused', async () => {
    expect(await problems({ name: '   ' })).toEqual(['name']);
    const dto = plainToInstance(CreateSpecializationDto, { name: '  Cardiology ' });
    expect(await validate(dto)).toEqual([]);
    expect(dto.name).toBe('Cardiology');
  });

  it('refuses a name longer than 80 characters', async () => {
    expect(await problems({ name: 'x'.repeat(81) })).toEqual(['name']);
  });
});
