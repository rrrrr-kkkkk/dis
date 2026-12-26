import { passwordRules } from '../../../modules/auth/authSchemas';
import styles from './PasswordStrength.module.scss';

export function PasswordStrength({ password }: { password: string }) {
  const score = passwordRules.filter(rule => rule.test(password)).length;
  const label = !password ? 'Not entered' : score <= 1 ? 'Weak' : score === 2 ? 'Fair' : score === 3 ? 'Almost strong' : 'Strong';
  const tone = !password ? 'empty' : score <= 1 ? 'weak' : score < 4 ? 'fair' : 'strong';
  return <div className={styles.segments} role="meter" aria-label="Password strength" aria-valuemin={0} aria-valuemax={4} aria-valuenow={score} aria-valuetext={label}>
      {[1,2,3,4].map(index => <span key={index} data-tone={password && index <= Math.max(1,score) ? tone : 'empty'} />)}
  </div>;
}
