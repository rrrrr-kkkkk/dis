import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useEmailAvailability } from '../../src/modules/auth/useEmailAvailability';

const trigger = vi.hoisted(() => vi.fn((request: { email: string }) => ({
  unwrap: async () => ({ available: request.email !== 'taken@example.com' }),
  abort: vi.fn(),
})));
vi.mock('../../src/app/apiSlice', () => ({ useEmailAvailabilityMutation: () => [trigger] }));

afterEach(() => { vi.useRealTimers(); trigger.mockClear(); });

describe('Debounced email availability', () => {
  it('waits for typing to settle and checks the latest email', async () => {
    vi.useFakeTimers();
    const { result, rerender, unmount } = renderHook(({email}) => useEmailAvailability(email,true), {initialProps:{email:'taken@example.com'}});
    await act(async()=>{ await vi.advanceTimersByTimeAsync(449); });
    expect(trigger).not.toHaveBeenCalled();
    await act(async()=>{ await vi.advanceTimersByTimeAsync(1); });
    expect(result.current).toBe('taken');
    rerender({email:'available@example.com'});
    expect(result.current).toBe('checking');
    await act(async()=>{ await vi.advanceTimersByTimeAsync(450); });
    expect(result.current).toBe('available');
    expect(trigger).toHaveBeenLastCalledWith({email:'available@example.com'});
    unmount();
  });
});
