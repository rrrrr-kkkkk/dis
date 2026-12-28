import { useEffect, useRef, useState } from 'react';
import { friendlyError, useSettingsQuery, useUpdateSettingsMutation, useStatusQuery, useChooseDataFolderMutation } from '../../app/apiSlice';
import { updateConnectionInfo } from '../../app/globalSlice';
import { useAppDispatch, useAppSelector } from '../../app/store';
import { AppShell } from '../../components/organisms/AppShell/AppShell';
import { Button } from '../../components/atoms/Button/Button';
import { Input } from '../../components/atoms/Input/Input';
import { Icon } from '../../components/atoms/Icon/Icon';
import { Badge } from '../../components/atoms/Badge/Badge';
import { Select } from '../../components/atoms/Select/Select';
import { Banner } from '../../components/molecules/Banner/Banner';
import { ThemeSelector } from '../../components/molecules/ThemeSelector/ThemeSelector';
import type { Command } from '../../components/organisms/CommandPalette/CommandPalette';
import { settingsSchema } from '../../modules/settings/settingsSchema';
import type { SettingValue, SettingKey } from '../../types/api';
import styles from './SettingsPage.module.scss';
import { assetUrl } from '../../utils/assetLoader';

const labels: Record<SettingKey, string> = {
  request_timeout_seconds: 'Request time-out (seconds)',
  log_level: 'Log level',
  daily_briefing_time: 'Daily briefing time',
  max_parallel_jobs: 'Max parallel background jobs',
  api_port: 'API port',
  data_folder: 'Data folder',
};

// Match the built-in defaults in the backend settings/config modules.
const defaultValues: Record<SettingKey, string> = {
  request_timeout_seconds: '30',
  log_level: 'info',
  daily_briefing_time: '07:30',
  max_parallel_jobs: '2',
  api_port: '8000',
  data_folder: 'data',
};

function SettingsForm({ rows }: { rows: SettingValue[] }) {
  const [draft, setDraft] = useState<Partial<Record<SettingKey, string>>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState('');
  const [folderMessage, setFolderMessage] = useState('');
  const [update, { isLoading, error }] = useUpdateSettingsMutation();
  const [chooseFolder, { isLoading: choosingFolder }] = useChooseDataFolderMutation();
  const dispatch = useAppDispatch();
  const status = useStatusQuery();
  const dirty = Object.keys(draft).length > 0;
  const pending = rows.some(row => row.pending_restart);
  const pendingPort = rows.find(row => row.key === 'api_port' && row.pending_restart);
  const pendingFolder = rows.find(row => row.key === 'data_folder' && row.pending_restart);
  const busy = isLoading || choosingFolder;

  function change(key: SettingKey, value: string) {
    setDraft(old => ({ ...old, [key]: value }));
    const result = settingsSchema.safeParse({ [key]: value });
    setErrors(old => ({ ...old, [key]: result.success ? '' : result.error.issues[0].message }));
  }

  async function browseFolder() {
    setFolderMessage('');
    try {
      const result = await chooseFolder().unwrap();
      if (result.path !== null) {
        change('data_folder', result.path);
        setFolderMessage('Folder selected. Save changes to apply after restart. You can reuse a previous Lumi data folder.');
      } else {
        setFolderMessage('No folder selected.');
      }
    } catch (cause) {
      setFolderMessage(friendlyError(cause)?.message ?? 'Could not open the folder chooser. Enter the folder path manually.');
    }
  }

  async function save() {
    setNotice('');
    const parsed = settingsSchema.safeParse(draft);
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map(issue => [String(issue.path[0]), issue.message])));
      return;
    }
    setErrors({});
    try {
      const updated = await update(parsed.data).unwrap();
      setDraft({});
      setNotice(updated.some(row => row.pending_restart) ? 'Settings saved. Restart the backend to apply pending changes.' : 'Settings saved.');
      try { dispatch(updateConnectionInfo(await status.refetch().unwrap())); } catch { /* Connection status is displayed separately. */ }
    } catch { /* The API layer provides the error banner. */ }
  }

  function resetRow(row: SettingValue) {
    const value = defaultValues[row.key];
    if (!row.editable || busy) return;
    setNotice('');
    if (row.key === 'data_folder') setFolderMessage('');
    if (String(row.value) === value) {
      // A reset to the already saved value cancels only this row's draft.
      setDraft(old => {
        const next = { ...old };
        delete next[row.key];
        return next;
      });
      setErrors(old => ({ ...old, [row.key]: '' }));
    } else {
      change(row.key, value);
    }
  }

  return <section className={styles.settings}>
    <div className={styles.heading}>
      <div><h1>Settings</h1><p>Change what is safe while Lumi is running. Settings that need a restart say so.</p></div>
      <div className={styles.actions}>
        <Button variant="quiet" disabled={!dirty || busy} onClick={() => { setDraft({}); setErrors({}); setNotice(''); setFolderMessage(''); }}>Discard</Button>
        <Button className={styles.save} disabled={!dirty || busy || Object.values(errors).some(Boolean)} onClick={save}><Icon name="check"/>{isLoading ? 'Saving…' : 'Save changes'}</Button>
      </div>
    </div>
    {notice && <Banner tone="success">{notice}</Banner>}
    {error && !notice && <Banner>{friendlyError(error)?.message}</Banner>}
    {pending && <Banner tone="warning"><strong>Restart required.</strong> Stop the backend with Ctrl+C and start it again.
      {pendingPort && <p>Start with <code>python -m app.run</code> (without --port), then reconnect using port {pendingPort.value}.</p>}
      {pendingFolder && <p>Latest managed data will be copied to {pendingFolder.value}. The original and any previous destination snapshot are preserved.</p>}
    </Banner>}
    <div className={styles.tableCard}>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead><tr><th>Setting</th><th>Value</th><th>Comes from</th><th>When it applies</th></tr></thead>
          <tbody>{rows.map(row => <tr key={row.key} id={'setting-row-'+row.key} tabIndex={-1}>
            <th scope="row"><label htmlFor={row.key}>{labels[row.key]}</label></th>
            <td>
              {row.key === 'log_level' ?
                <Select id={row.key} disabled={!row.editable || busy} value={draft[row.key] ?? row.value} onChange={event => change(row.key, event.target.value)}>
                  {['debug','info','warning','error'].map(level => <option value={level} key={level}>{level.toUpperCase()}</option>)}
                </Select> :
                <div className={row.key === 'data_folder' ? styles.folderField : undefined}>
                  <Input id={row.key} className={row.key === 'data_folder' ? styles.path : undefined} inputMode={['api_port','request_timeout_seconds','max_parallel_jobs'].includes(row.key) ? 'numeric' : undefined}
                    disabled={!row.editable || busy} value={draft[row.key] ?? row.value} aria-invalid={!!errors[row.key]} aria-describedby={errors[row.key] ? row.key + '-error' : undefined} onChange={event => change(row.key,event.target.value)}/>
                  {row.key==='data_folder' && <Button variant="secondary" className={styles.browse} disabled={!row.editable || busy} onClick={browseFolder}><Icon name="folder-open" size={16}/>{choosingFolder?'Choosing…':'Browse'}</Button>}
                </div>}
              {row.key==='data_folder' && folderMessage && <p className={styles.settingHint} role="status">{folderMessage}</p>}
              {row.pending_restart && row.active_value != null && <p className={styles.settingHint}>Currently using: {row.active_value}</p>}
              {!row.editable && <p className={styles.settingHint}>{row.key === 'api_port' ? 'Remove the API_PORT shell override and start without --port to edit this setting.' : 'Controlled by a process override. Remove the override and restart to edit.'}</p>}
              {errors[row.key] && <span id={row.key+'-error'} className={styles.error} role="alert"><Icon name="circle-alert"/>{errors[row.key]}</span>}
            </td>
            <td><Badge title={row.editable ? undefined : 'Controlled by a process-level override'}>{row.source}</Badge>{!row.editable && <Icon name="lock"/>}</td>
            <td>
              <div className={styles.applyCell}>
                <Badge dot tone={row.needs_restart ? 'warning' : 'success'}>{row.pending_restart ? 'Restart pending' : row.needs_restart ? 'Needs restart' : 'Applies now'}</Badge>
                <Button
                  variant="quiet"
                  className={styles.resetIcon}
                  aria-label={`Reset ${labels[row.key]} to default`}
                  title={row.editable ? `Reset to default: ${row.key === 'log_level' ? defaultValues[row.key].toUpperCase() : defaultValues[row.key]}` : 'Controlled by a process-level override'}
                  disabled={!row.editable || busy || (String(draft[row.key] ?? row.value) === defaultValues[row.key] && !errors[row.key])}
                  onClick={() => resetRow(row)}
                >
                  {assetUrl('icons', 'rotate-ccw.svg') ? <Icon name="rotate-ccw" size={16}/> : <span aria-hidden="true">↶</span>}
                </Button>
              </div>
            </td>
          </tr>)}</tbody>
        </table>
      </div>
    </div>
  </section>;
}

export function SettingsPage() {
  const settings = useSettingsQuery();
  const status = useStatusQuery();
  const waitingForRestart = settings.data?.some(row => row.pending_restart) ?? false;
  const lastSettingsRefresh = useRef<number | undefined>(undefined);
  // Reuse the existing connection heartbeat to clear pending state after restart.
  // Normal settings do not need a separate polling interval.
  useEffect(() => {
    if (!status.isSuccess || !status.fulfilledTimeStamp || lastSettingsRefresh.current === status.fulfilledTimeStamp) return;
    lastSettingsRefresh.current = status.fulfilledTimeStamp;
    if (waitingForRestart || settings.isError) void settings.refetch();
  }, [status.isSuccess, status.fulfilledTimeStamp, waitingForRestart, settings.isError, settings.refetch]);
  const [connectionMessage, setConnectionMessage] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (drawerOpen && drawer.current && !drawer.current.open) drawer.current.showModal();
  }, [drawerOpen]);
  function closeDrawer() { drawer.current?.close(); setDrawerOpen(false); }
  const address = useAppSelector(state => state.global.connection?.address);
  const keywords: Record<SettingKey,string> = {
    request_timeout_seconds:'timeout network response seconds wait',
    log_level:'logging debug info warning error logs',
    daily_briefing_time:'schedule time reminder briefing',
    max_parallel_jobs:'jobs concurrency parallel limit',
    api_port:'server backend address port environment',
    data_folder:'folder directory storage path browse location',
  };
  const settingCommands: Command[] = (settings.data ?? []).map(row => ({
    label: labels[row.key],
    description: 'Go to this setting',
    keywords: keywords[row.key],
    icon: row.key === 'data_folder' ? 'folder-open' : 'settings',
    run: () => {
      requestAnimationFrame(() => {
        const input = document.getElementById(row.key);
        const target = document.getElementById('setting-row-' + row.key);
        target?.scrollIntoView({block:'center',inline:'nearest'});
        if (input instanceof HTMLInputElement || input instanceof HTMLSelectElement) {
          if (!input.disabled) { input.focus({preventScroll:true}); return; }
        }
        target?.focus({preventScroll:true});
      });
    },
  }));
  async function testConnection() {
    try { await status.refetch().unwrap(); void settings.refetch(); setConnectionMessage('Connection successful.'); }
    catch (cause) { setConnectionMessage(friendlyError(cause)?.message ?? 'Connection failed.'); }
  }
  const sideCards = <>
    <section className={styles.card}>
      <h3>Connection</h3>
      <p className={styles.connection}>{address?.replace(/^https?:\/\//,'')} · {status.error ? 'Not connected' : status.isFetching ? 'Checking' : 'Connected'}</p>
      <Button variant="secondary" className={styles.testConnection} disabled={status.isFetching} onClick={testConnection}><Icon name="plug"/>{status.isFetching ? 'Testing…' : 'Test connection'}</Button>
      {connectionMessage && <p role="status">{connectionMessage}</p>}
    </section>
    <section className={styles.card}><h3>Appearance</h3><ThemeSelector/></section>
    <section className={styles.card}>
      <h3>Which value wins</h3>
      <ol className={styles.precedence}><li>Command line</li><li>Environment</li><li>Settings file</li><li>Built-in default</li></ol>
      <p className={styles.muted}>As defined by your backend.</p>
    </section>
  </>;
  return <AppShell title="Settings" extraCommands={settingCommands}>
    <div className={styles.layout}>
      <div className={styles.drawerTrigger}><Button variant="secondary" onClick={() => setDrawerOpen(true)}><Icon name="sliders-horizontal"/>Connection & appearance</Button></div>
      {settings.isLoading ? <section className={styles.card} role="status">Loading settings…</section> : settings.error ?
        <Banner action={<Button variant="secondary" onClick={() => settings.refetch()}>Retry</Button>}>{friendlyError(settings.error)?.message}</Banner> :
        settings.data ? <SettingsForm rows={settings.data}/> : <Banner tone="info">No settings returned by the backend.</Banner>}
      <aside className={styles.side} aria-label="Supporting settings">{sideCards}</aside>
    </div>
    {drawerOpen && <dialog ref={drawer} className={styles.drawer} aria-label="Connection and appearance" onCancel={event=>{event.preventDefault();closeDrawer();}}><div className={styles.drawerHeader}><h2>Supporting settings</h2><Button variant="quiet" onClick={closeDrawer}>Close</Button></div><div className={styles.drawerBody}>{sideCards}</div></dialog>}
  </AppShell>;
}

