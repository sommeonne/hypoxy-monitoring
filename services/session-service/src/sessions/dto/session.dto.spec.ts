import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SESSION_NOTES_MAX_LENGTH } from '@hypoxy/contracts';
import { StartSessionDto, UpdateSessionNotesDto } from './session.dto';

describe('session DTOs', () => {
  it('validates the O2 setting and the planned duration', async () => {
    const valid = plainToInstance(StartSessionDto, {
      bookingId: '00000000-0000-4000-8000-000000000101',
      o2Percentage: 12.5,
      plannedDurationSeconds: null,
    });
    expect(await validate(valid)).toEqual([]);
    const invalid = plainToInstance(StartSessionDto, {
      bookingId: '00000000-0000-4000-8000-000000000101',
      o2Percentage: 30,
      plannedDurationSeconds: 99_999,
    });
    expect((await validate(invalid)).map((error) => error.property)).toEqual([
      'o2Percentage',
      'plannedDurationSeconds',
    ]);
  });

  it('clears blank notes and limits the length', async () => {
    const blank = plainToInstance(UpdateSessionNotesDto, { notes: '   ' });
    expect(blank.notes).toBeNull();
    expect(await validate(blank)).toEqual([]);
    const long = plainToInstance(UpdateSessionNotesDto, {
      notes: 'x'.repeat(SESSION_NOTES_MAX_LENGTH + 1),
    });
    expect(await validate(long)).toHaveLength(1);
  });
});
