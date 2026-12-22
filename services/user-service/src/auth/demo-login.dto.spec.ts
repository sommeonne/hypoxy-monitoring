import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DemoLoginDto } from './demo-login.dto';

describe('DemoLoginDto', () => {
  it.each([
    [{ role: 'doctor' }, true],
    [{ email: ' Doctor@Example.com ' }, true],
    [{}, false],
    [{ role: 'doctor', email: 'doctor@example.com' }, false],
    [{ role: 'service' }, false],
    [{ email: 'not an email' }, false],
    [{ email: null }, false],
  ])('takes a role or an email, not both: %o', async (body, valid) => {
    const dto = plainToInstance(DemoLoginDto, body);
    expect((await validate(dto)).length === 0).toBe(valid);
    if (valid && 'email' in body) expect(dto.email).toBe('doctor@example.com');
  });
});
