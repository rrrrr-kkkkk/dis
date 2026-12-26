import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../../app/store';
import { apiSlice, friendlyError, useLogoutMutation, useStatusQuery } from '../../../app/apiSlice';
import { forgetConnection, setTheme, signOut, updateConnectionInfo } from '../../../app/globalSlice';
import { assetUrl } from '../../../utils/assetLoader';
import { Brand } from '../../atoms/Brand/Brand';
import { Icon } from '../../atoms/Icon/Icon';
import { Kbd } from '../../atoms/Kbd/Kbd';
import { Button } from '../../atoms/Button/Button';
import { Banner } from '../../molecules/Banner/Banner';
import { CommandPalette, type Command } from '../CommandPalette/CommandPalette';
import styles from './AppShell.module.scss';

const nav = [
  [['Chat','message-square']],
  [['Tasks','list-checks'],['Notes','sticky-note'],['Calendar','calendar'],['Files','folder']],
  [['Documents','file-text']],
  [['Jobs','clock'],['Runs','git-branch'],['Workflows','workflow'],['Assistants','bot']],
  [['Approvals','shield-check'],['Rules','shield-alert'],['Audit','scroll-text'],['Memory','brain']],
  [['Usage & cost','coins'],['Models','cpu'],['Settings','settings']],
];

export function AppShell({ title, children, extraCommands = [] }: { title: string; children: ReactNode; extraCommands?: Command[] }) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { connection, user, info } = useAppSelector(state => state.global);
  const status = useStatusQuery(undefined, { pollingInterval: 5000, refetchOnMountOrArgChange: true });
  const [logout] = useLogoutMutation();
  const [details, setDetails] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const searchButton = useRef<HTMLButtonElement>(null);
  const error = friendlyError(status.error);
  const connectionInfo = status.data ?? info;
  const llmMissing = connectionInfo?.llm_key_configured === false;
  const modelMissing = !llmMissing && connectionInfo?.llm_configured === false;
  const address = connection?.address.replace(/^https?:\/\//, '') ?? '';
  const rawCost = connectionInfo?.today_cost_usd;
  const usage = rawCost !== undefined && Number.isFinite(Number(rawCost))
    ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(rawCost)) + ' today'
    : 'Usage unavailable';
  const statusLabel = error?.code === 'TOKEN_REJECTED' ? 'Token rejected' : error?.code === 'TIMEOUT' ? 'Slow reply' : error ? 'Not reachable' : status.isLoading ? 'Connecting' : 'Connected';
  const statusTone = error?.code === 'TOKEN_REJECTED' || error?.code === 'TIMEOUT' || status.isLoading ? 'warning' : error ? 'error' : 'success';

  useEffect(() => {
    if (status.data) dispatch(updateConnectionInfo(status.data));
  }, [status.data, dispatch]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setDetails(false);
        setPaletteOpen(true);
      }
      if (event.key === 'Escape') setDetails(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  async function endSession() {
    try { await logout().unwrap(); } catch { /* Clear the local session even if offline. */ }
    finally {
      dispatch(signOut());
      dispatch(apiSlice.util.resetApiState());
      navigate('/login', { replace: true });
    }
  }
  function forget() {
    dispatch(forgetConnection());
    dispatch(apiSlice.util.resetApiState());
    navigate('/connect', { replace: true });
  }

  const commands: Command[] = [
    { label: 'Settings', description: 'Open runtime settings', icon: 'settings', run: () => navigate('/settings') },
    ...extraCommands,
    { label: 'Test connection', description: 'Retry the local backend', icon: 'plug', run: () => { void status.refetch(); setDetails(true); } },
    { label: 'Light theme', description: 'Appearance', icon: 'sliders-horizontal', run: () => dispatch(setTheme('light')) },
    { label: 'Dark theme', description: 'Appearance', icon: 'sliders-horizontal', run: () => dispatch(setTheme('dark')) },
    { label: 'System theme', description: 'Appearance', icon: 'sliders-horizontal', run: () => dispatch(setTheme('system')) },
    { label: 'Update access token', description: 'Change connection', icon: 'key-round', run: () => navigate('/connect') },
    { label: 'Sign out', description: 'End the current session', icon: 'user', run: () => { void endSession(); } },
  ];

  return <div className={styles.shell}>
    <aside className={styles.rail} aria-label="Application sidebar">
      <div className={styles.brand}><Brand compactAtNarrow/></div>
      <nav aria-label="Main navigation">
        {nav.map((group, index) => <div className={styles.group} key={index}>
          {group.map(([label, icon]) => {
            const content = <>{assetUrl('icons', icon + '.svg') ? <Icon name={icon} size={17}/> : <span className={styles.initial} aria-hidden="true">{label[0]}</span>}<span className={styles.navLabel}>{label}</span></>;
            return label === 'Settings' ? <Link className={styles.active} key={label} to="/settings" aria-current="page" aria-label={label} title={label}>{content}</Link> :
              <button type="button" key={label} disabled aria-label={label} title={label + ' — available in a later milestone'}>{content}</button>;
          })}
        </div>)}
      </nav>
      <div className={styles.profile}>
        <span className={styles.avatar} aria-hidden="true">{user?.name?.split(' ').map(part=>part[0]).slice(0,2).join('').toUpperCase() ?? 'U'}</span>
        <div className={styles.profileText}><strong>{user?.name}</strong><span>Local profile</span></div>
        <Button variant="quiet" onClick={endSession} aria-label="Sign out" className={styles.signout}>Sign out</Button>
      </div>
    </aside>
    <div className={styles.main}>
      <header className={styles.top}>
        <h2>{title}</h2>
        <button ref={searchButton} className={styles.search} onClick={() => { setDetails(false); setPaletteOpen(true); }} aria-label="Ask or search, Control K">
          <Icon name="search" size={16}/><span>Ask or search</span><Kbd>Ctrl K</Kbd>
        </button>
        <button className={styles.status} data-tone={statusTone} aria-expanded={details} onClick={() => setDetails(value => !value)}>
          <span className={styles.dot}/><span role="status">{statusLabel}{address && !error && <span className={styles.address}> · {address}</span>}</span>
        </button>
        <span className={styles.usage} aria-label={usage}><Icon name="coins" size={16}/>{usage}</span>
        {details && <section className={styles.details} aria-label="Connection details">
          <strong>{statusLabel}</strong><p>{address}</p>
          {llmMissing && <p>LLM key missing.</p>}{modelMissing && <p>Model configuration is incomplete.</p>}{error && <p>{error.message}</p>}
          <Button variant="secondary" onClick={() => status.refetch()}>Retry now</Button>
          <Link to="/connect">Update token</Link><Button variant="quiet" onClick={forget}>Forget this token</Button>
        </section>}
      </header>
      <div className={styles.bannerSlot}>
        {error ? <Banner tone={statusTone === 'warning' ? 'warning' : 'error'} action={error.code === 'TOKEN_REJECTED' ? <Link to="/connect">Update token</Link> : <Button variant="secondary" onClick={() => status.refetch()}>Retry now</Button>}>
          <strong>{statusLabel}.</strong> {error.message}
        </Banner> : llmMissing ? <Banner tone="warning"><strong>The LLM key is missing.</strong> Set LLM_API_KEY in the backend environment file and restart.</Banner> : modelMissing ?
          <Banner tone="warning"><strong>The model is not configured.</strong> Set LLM_PROVIDER, LLM_BASE_URL and LLM_MODEL, then restart the backend.</Banner> : null}
      </div>
      <main className={styles.content}>{children}</main>
    </div>
    {paletteOpen && <CommandPalette commands={commands} onClose={() => { setPaletteOpen(false); searchButton.current?.focus(); }}/>}
  </div>;
}

