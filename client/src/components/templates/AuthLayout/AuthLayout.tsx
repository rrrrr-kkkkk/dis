import type {ReactNode} from 'react';
import {Brand} from '../../atoms/Brand/Brand';
import {ThemeSelector} from '../../molecules/ThemeSelector/ThemeSelector';
import {Icon} from '../../atoms/Icon/Icon';
import styles from './AuthLayout.module.scss';
export function AuthLayout({children}:{children:ReactNode}) {
  return <main className={styles.layout}>
    <section className={styles.intro}>
      <Brand/>
      <div className={styles.story}>
        <h1>Your local desktop assistant.</h1>
        <p>Lumi brings your personal workspace, assistant capabilities and daily routines together. Connect securely to your local backend and keep control of your information.</p>
        <div className={styles.features}>
          <div><Icon name="shield-check" size={22}/><section><h3>Local-first by design</h3><p>Connect to your own backend with a local access token and secure account.</p></section></div>
          <div><Icon name="list-checks" size={22}/><section><h3>One place for everyday work</h3><p>A foundation for tasks, notes, calendar and document tools.</p></section></div>
          <div><Icon name="bot" size={22}/><section><h3>Your choice of model</h3><p>Configure the assistant's provider and model in your backend settings.</p></section></div>
        </div>
      </div>
      <ThemeSelector/>
    </section>
    <section className={styles.form}>{children}</section>
  </main>;
}
