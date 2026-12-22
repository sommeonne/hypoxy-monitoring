import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { BlockedDayParams, BookingSettingsBody, WorkingHoursBody } from './schedule.dto';

async function isValid(type: new () => object, body: object): Promise<boolean> {
  return (await validate(plainToInstance(type, body))).length === 0;
}

const monday = { weekday: 1, from: '09:00', to: '17:00' };

describe('schedule DTOs', () => {
  it.each([
    [{ slotMinutes: 45, priceCents: 100 }, true],
    [{ slotMinutes: 90, priceCents: 100_000 }, true],
    [{ slotMinutes: 50, priceCents: 4000 }, false],
    [{ slotMinutes: 60, priceCents: 99 }, false],
    [{ slotMinutes: 60, priceCents: 100_001 }, false],
    [{ slotMinutes: 60, priceCents: 40.5 }, false],
  ])('checks the settings %o', async (body, valid) => {
    expect(await isValid(BookingSettingsBody, body)).toBe(valid);
  });

  it.each([
    ['one day', [monday], true],
    ['no days at all', [], true],
    ['an end before the start', [{ ...monday, to: '08:00' }], false],
    ['an end equal to the start', [{ ...monday, to: '09:00' }], false],
    ['24:00', [{ ...monday, to: '24:00' }], false],
    ['a time without a leading zero', [{ ...monday, from: '9:00' }], false],
    ['weekday 8', [{ ...monday, weekday: 8 }], false],
    ['the same weekday twice', [monday, { ...monday, from: '18:00', to: '19:00' }], false],
  ])('checks working hours: %s', async (_name, hours, valid) => {
    expect(await isValid(WorkingHoursBody, { hours })).toBe(valid);
  });

  it.each([
    ['2027-02-28', true],
    ['2027-02-30', false],
    ['2027-2-3', false],
    ['2027-02-28T00:00:00Z', false],
  ])('checks the day %s', async (date, valid) => {
    expect(await isValid(BlockedDayParams, { date })).toBe(valid);
  });
});
