import { useEffect, useState } from 'react';
import { z } from 'zod';
import { useEmailAvailabilityMutation } from '../../app/apiSlice';

type Availability = 'idle' | 'checking' | 'available' | 'taken' | 'unavailable';

export function useEmailAvailability(email: string, enabled: boolean): Availability {
  const [check] = useEmailAvailabilityMutation();
  const [result, setResult] = useState<{ email: string; status: Availability }>({ email: '', status: 'idle' });
  const normalized = email.trim().toLowerCase();
  const valid = enabled && z.string().email().safeParse(normalized).success;
  useEffect(() => {
    if (!valid) return;
    let current = true;
    let pending: ReturnType<typeof check> | undefined;
    const timer = window.setTimeout(async () => {
      setResult({ email: normalized, status: 'checking' });
      pending = check({ email: normalized });
      try {
        const response = await pending.unwrap();
        if (current) setResult({ email: normalized, status: response.available ? 'available' : 'taken' });
      } catch {
        if (current) setResult({ email: normalized, status: 'unavailable' });
      }
    }, 450);
    return () => { current = false; window.clearTimeout(timer); pending?.abort(); };
  }, [normalized, valid, check]);
  return valid ? result.email === normalized ? result.status : 'checking' : 'idle';
}
