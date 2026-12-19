import { describe, expect, it } from 'vitest';
import { makePatient } from '@/test/fixtures';
import { filterPatients, sortPatients } from './patient-filter';

const taras = makePatient();
const iryna = makePatient({
  id: 'p-2',
  firstName: 'Iryna',
  lastName: 'Shevchenko',
  cardNumber: 'HX-1002',
  email: 'iryna@example.com',
  phone: '+38 (067) 222-33-44',
  groupId: 'g-2',
});

describe('filterPatients', () => {
  it('matches name, card, email and phone digits', () => {
    expect(filterPatients([taras, iryna], { query: 'shev', groupId: null })).toEqual([iryna]);
    expect(filterPatients([taras, iryna], { query: 'hx-1001', groupId: null })).toEqual([taras]);
    expect(filterPatients([taras, iryna], { query: 'IRYNA@', groupId: null })).toEqual([iryna]);
    expect(filterPatients([taras, iryna], { query: '2223344', groupId: null })).toEqual([iryna]);
    expect(filterPatients([taras, iryna], { query: '  ', groupId: null })).toHaveLength(2);
  });

  it('filters by group', () => {
    expect(filterPatients([taras, iryna], { query: '', groupId: 'g-2' })).toEqual([iryna]);
  });
});

describe('sortPatients', () => {
  it('sorts by last name, then first name', () => {
    expect(sortPatients([iryna, taras]).map((p) => p.lastName)).toEqual(['Melnyk', 'Shevchenko']);
  });
});
