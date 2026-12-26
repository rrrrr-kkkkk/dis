import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PasswordStrength } from '../../src/components/molecules/PasswordStrength/PasswordStrength';
import { registerSchema } from '../../src/modules/auth/authSchemas';

afterEach(cleanup);
describe('Password rules',()=>{
  it('shows weak and strong feedback and validates the same criteria',()=>{
    const {rerender}=render(<PasswordStrength password="weak"/>);
    expect(screen.getByRole('meter').getAttribute('aria-valuetext')).toBe('Weak');
    rerender(<PasswordStrength password="StrongPassword123!"/>);
    expect(screen.getByRole('meter').getAttribute('aria-valuenow')).toBe('4');
    expect(screen.getByRole('meter').getAttribute('aria-valuetext')).toBe('Strong');
    expect(registerSchema.safeParse({name:'Test User',email:'test@example.com',password:'StrongPassword123!',confirm_password:'StrongPassword123!'}).success).toBe(true);
    expect(registerSchema.safeParse({name:'Test User',email:'test@example.com',password:'weakpassword123',confirm_password:'weakpassword123'}).success).toBe(false);
  });
  it.each([
    ['', 'Enter your password.'],
    ['weak', 'At least 12 characters.'],
    ['longpassword123!', 'Uppercase and lowercase letters.'],
    ['LongPassword!', 'At least one number.'],
    ['LongPassword123', 'At least one special character.'],
    ['LongPassword123!'.repeat(10), 'Use no more than 128 characters.'],
  ])('returns only the first relevant password issue for %s', (password, message) => {
    const result = registerSchema.safeParse({name:'Test User',email:'test@example.com',password,confirm_password:password});
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.flatten().fieldErrors.password).toEqual([message]);
  });
});
