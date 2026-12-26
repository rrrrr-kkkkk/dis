import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../atoms/Icon/Icon';
import { Input } from '../../atoms/Input/Input';
import styles from './CommandPalette.module.scss';

export interface Command { label: string; description: string; icon: string; keywords?: string; run: () => void }

function normalizeSearch(value: string) {
  return value.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function searchCommands(commands: Command[], query: string): Command[] {
  const normalized = normalizeSearch(query);
  if (!normalized) return commands;
  const words = normalized.split(/\s+/);
  return commands.map((command, order) => {
    const label = normalizeSearch(command.label);
    const haystack = normalizeSearch(command.label + ' ' + command.description + ' ' + (command.keywords ?? ''));
    return { command, order, matches: words.every(word => haystack.includes(word)), rank: label.startsWith(normalized) ? 0 : label.includes(normalized) ? 1 : 2 };
  }).filter(item => item.matches).sort((a,b)=>a.rank-b.rank||a.order-b.order).map(item=>item.command);
}

export function CommandPalette({ commands, onClose }: { commands: Command[]; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const filtered = searchCommands(commands, query);
  const selected = Math.min(index, Math.max(0, filtered.length - 1));
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    field.current?.focus();
    return () => { if (element?.open) element.close(); };
  }, []);

  useEffect(() => {
    document.getElementById('command-option-'+selected)?.scrollIntoView?.({block:'nearest'});
  }, [selected,query]);

  function close() { dialog.current?.close(); onClose(); }
  function execute(command: Command) { close(); command.run(); }

  return <dialog ref={dialog} className={styles.dialog} aria-labelledby="command-title" onCancel={event => { event.preventDefault(); close(); }}>
    <header className={styles.header}><h2 id="command-title">Ask or search</h2><button type="button" onClick={close} aria-label="Close command palette"><Icon name="x"/>Esc</button></header>
    <div className={styles.search}><Icon name="search"/><Input ref={field} role="combobox" aria-label="Search commands" aria-expanded="true" aria-controls="command-results" aria-activedescendant={filtered.length?'command-option-'+selected:undefined} placeholder="Search settings and commands…" value={query} onChange={event=>{setQuery(event.target.value);setIndex(0);}} onKeyDown={event=>{
      if(event.key==='ArrowDown'){event.preventDefault();setIndex(Math.max(0,Math.min(selected+1,filtered.length-1)));}
      if(event.key==='ArrowUp'){event.preventDefault();setIndex(Math.max(selected-1,0));}
      if(event.key==='Enter'&&filtered[selected]){event.preventDefault();execute(filtered[selected]);}
    }}/></div>
    <div className={styles.results} id="command-results" role="listbox" aria-label="Available commands">
      {filtered.length ? filtered.map((command, itemIndex)=><button type="button" role="option" id={'command-option-'+itemIndex} key={command.label} aria-selected={itemIndex===selected} tabIndex={-1} data-active={itemIndex===selected} onMouseEnter={()=>setIndex(itemIndex)} onClick={()=>execute(command)}><Icon name={command.icon}/><span><strong>{command.label}</strong><small>{command.description}</small></span></button>) : <p role="status">No commands match your search.</p>}
    </div>
    <footer className={styles.footer}><span>↑ ↓ Navigate</span><span>Enter Select</span><span>Esc Close</span></footer>
  </dialog>;
}
