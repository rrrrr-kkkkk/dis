import {afterEach,describe,expect,it,vi} from 'vitest';
import {cleanup,render,screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {Button} from '../../src/components/atoms/Button/Button';

afterEach(cleanup);
describe('Button',()=>{
  it('calls action only when enabled',async()=>{
    const action=vi.fn(),user=userEvent.setup();
    const {rerender}=render(<Button onClick={action}>Connect</Button>);
    await user.click(screen.getByRole('button',{name:'Connect'}));
    expect(action).toHaveBeenCalledTimes(1);
    rerender(<Button onClick={action} disabled>Connect</Button>);
    await user.click(screen.getByRole('button',{name:'Connect'}));
    expect(action).toHaveBeenCalledTimes(1);
  });
});
