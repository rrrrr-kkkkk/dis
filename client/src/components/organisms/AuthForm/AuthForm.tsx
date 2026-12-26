import {useEffect,useState} from 'react';
import {useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {z} from 'zod';
import {Link,useLocation,useNavigate} from 'react-router-dom';
import {useLoginMutation,useRegisterMutation,friendlyError} from '../../../app/apiSlice';
import {useAppDispatch} from '../../../app/store';
import {signIn} from '../../../app/globalSlice';
import {loginSchema,registerSchema} from '../../../modules/auth/authSchemas';
import {Button} from '../../atoms/Button/Button';
import {Input} from '../../atoms/Input/Input';
import {FormField} from '../../molecules/FormField/FormField';
import {Banner} from '../../molecules/Banner/Banner';
import {PasswordStrength} from '../../molecules/PasswordStrength/PasswordStrength';
import {useEmailAvailability} from '../../../modules/auth/useEmailAvailability';
import {Icon} from '../../atoms/Icon/Icon';
import type {RegisterRequest,LoginRequest,ApiError} from '../../../types/api';
import styles from './AuthForm.module.scss';

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const registerMode = mode === 'register';
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [login, loginState] = useLoginMutation();
  const [create, createState] = useRegisterMutation();
  const [visible, setVisible] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const formSchema: z.ZodType<RegisterRequest> = registerMode
    ? registerSchema
    : loginSchema.extend({ name: z.string(), confirm_password: z.string() });
  const { register, handleSubmit, formState: { errors }, reset, watch, setError: setFieldError } = useForm<RegisterRequest>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: '', email: '', password: '', confirm_password: '' },
    mode: 'onChange',
  });
  const email = watch('email');
  const password = watch('password');
  const availability = useEmailAvailability(email, registerMode);
  const busy = loginState.isLoading || createState.isLoading;

  useEffect(() => {
    reset();
    setError(null);
  }, [mode, reset]);

  async function submit(data: RegisterRequest) {
    setError(null);
    try {
      if (registerMode) {
        if (availability === 'taken') { setFieldError('email', {type:'manual', message:'An account with this email already exists.'}); return; }
        await create(data).unwrap();
        navigate('/login', { state: { registered: true } });
      } else {
        const credentials: LoginRequest = { email: data.email, password: data.password };
        dispatch(signIn(await login(credentials).unwrap()));
        navigate('/settings', { replace: true });
      }
    } catch (cause) {
      const mapped = friendlyError(cause);
      if (mapped?.code === 'EMAIL_EXISTS') setFieldError('email', {type:'server', message:mapped.message});
      else setError(mapped);
    }
  }

  return (
    <form className={styles.form} noValidate onSubmit={handleSubmit(submit)}>
      <div>
        <h1>{registerMode ? 'Create your account' : 'Welcome back'}</h1>
        <p>{registerMode ? 'Register to use your local Lumi account.' : 'Sign in to continue to Lumi.'}</p>
      </div>
      {location.state?.registered && !registerMode && <Banner tone="success">Account created. Sign in to continue.</Banner>}
      {error && <Banner>{error.message}</Banner>}
      {registerMode && (
        <FormField id="name" label="Full name" error={errors.name?.message}>
          <Input id="name" autoComplete="name" aria-invalid={!!errors.name} aria-describedby={errors.name ? 'name-error' : undefined} disabled={busy} {...register('name')} />
        </FormField>
      )}
      <FormField id="email" label="Email" error={errors.email?.message ?? (availability==='taken'?'An account with this email already exists.':undefined)}>
        <Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email || availability==='taken'} aria-describedby={errors.email || availability==='taken' ? 'email-error' : undefined} disabled={busy} {...register('email')} />
        {registerMode && availability !== 'idle' && availability !== 'taken' && <span role="status" className={availability === 'available' ? styles.available : styles.help}>{availability==='checking'?'Checking email availability…':availability==='available'?'Email is available.':'Could not check availability. Registration will verify it.'}</span>}
      </FormField>
      <FormField id="password" label="Password" error={errors.password?.message}>
        <div className={styles.password}>
          <Input id="password" type={visible ? 'text' : 'password'} autoComplete={registerMode ? 'new-password' : 'current-password'} disabled={busy} aria-invalid={!!errors.password} aria-describedby={errors.password ? 'password-error' : undefined} onFocus={() => setPasswordFocused(true)} {...register('password', { onBlur: () => setPasswordFocused(false) })} />
          <Button variant="secondary" onClick={() => setVisible(value => !value)} aria-label={visible ? 'Hide password' : 'Show password'}>
            <Icon name="eye"/>{visible ? 'Hide' : 'Show'}
          </Button>
        </div>
        {registerMode && passwordFocused && password.length > 0 && <PasswordStrength password={password}/>}
      </FormField>
      {registerMode && (
        <FormField id="confirm-password" label="Confirm password" error={errors.confirm_password?.message}>
          <Input id="confirm-password" type={visible ? 'text' : 'password'} autoComplete="new-password" aria-invalid={!!errors.confirm_password} aria-describedby={errors.confirm_password ? 'confirm-password-error' : undefined} disabled={busy} {...register('confirm_password')} />
        </FormField>
      )}
      <Button type="submit" disabled={busy || (registerMode && (availability==='checking'||availability==='taken'))}>
        {busy ? (registerMode ? 'Creating account…' : 'Signing in…') : (registerMode ? 'Create account' : 'Sign in')}
      </Button>
      <p>{registerMode ? 'Already have an account?' : 'New to Lumi?'} <Link to={registerMode ? '/login' : '/register'}>{registerMode ? 'Sign in' : 'Create an account'}</Link></p>
      <Link to="/connect">Change backend connection</Link>
    </form>
  );
}
