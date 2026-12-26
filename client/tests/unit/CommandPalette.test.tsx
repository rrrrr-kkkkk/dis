import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CommandPalette, searchCommands } from '../../src/components/organisms/CommandPalette/CommandPalette';

const originalShow = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype,'showModal');
const originalClose = Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype,'close');
beforeEach(()=>{
  Object.defineProperty(HTMLDialogElement.prototype,'showModal',{configurable:true,value:function(this:HTMLDialogElement){this.setAttribute('open','');}});
  Object.defineProperty(HTMLDialogElement.prototype,'close',{configurable:true,value:function(this:HTMLDialogElement){this.removeAttribute('open');}});
});
afterEach(()=>{
  cleanup();
  if(originalShow) Object.defineProperty(HTMLDialogElement.prototype,'showModal',originalShow); else Reflect.deleteProperty(HTMLDialogElement.prototype,'showModal');
  if(originalClose) Object.defineProperty(HTMLDialogElement.prototype,'close',originalClose); else Reflect.deleteProperty(HTMLDialogElement.prototype,'close');
  vi.restoreAllMocks();
});

it('filters available commands and executes the selection with Enter',async()=>{
  const user=userEvent.setup(), light=vi.fn(), dark=vi.fn(), close=vi.fn();
  render(<CommandPalette commands={[{label:'Light theme',description:'Appearance',icon:'settings',run:light},{label:'Dark theme',description:'Appearance',icon:'settings',run:dark}]} onClose={close}/>);
  await user.type(screen.getByLabelText('Search commands'),'Dark');
  await user.keyboard('{Enter}');
  expect(dark).toHaveBeenCalledOnce();
  expect(light).not.toHaveBeenCalled();
  expect(close).toHaveBeenCalledOnce();
});

it('matches settings aliases and multiple search terms without returning unrelated actions',()=>{
  const run=vi.fn();
  const commands=[{label:'Data folder',description:'Go to this setting',keywords:'location storage path',icon:'folder-open',run},{label:'API port',description:'Go to this setting',keywords:'backend server address',icon:'settings',run}];
  expect(searchCommands(commands,'folder location').map(command=>command.label)).toEqual(['Data folder']);
  expect(searchCommands(commands,'server port').map(command=>command.label)).toEqual(['API port']);
  expect(searchCommands(commands,'unavailable task')).toEqual([]);
});
