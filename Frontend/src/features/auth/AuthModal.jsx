import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Modal from '../../components/ui/Modal.jsx';
import FormField from '../../components/ui/FormField.jsx';
import Button from '../../components/ui/Button.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useModal } from '../../context/ModalContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { fetchCategories } from '../catalog/catalogApi.js';
import { CITIES } from '../../lib/constants.js';
import { getApiError, getApiErrorCode, getApiErrorDetails } from '../../lib/errors.js';
import { homePathForRole } from '../../lib/permissions.js';
import { queryKeys } from '../../lib/queryKeys.js';
import { NEPALI_PHONE_MESSAGE, NEPALI_PHONE_REGEX } from '../../lib/validators.js';
import {
  RiEyeLine,
  RiEyeOffLine,
  RiHomeLine,
  RiKeyLine,
  RiLockLine,
  RiMailLine,
  RiShieldCheckLine,
  RiSparklingLine,
  RiToolsLine
} from 'react-icons/ri';

const emailField = z.string().trim().email('Enter a valid email address');
const passwordField = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Za-z]/, 'Password must include a letter')
  .regex(/\d/, 'Password must include a number');

const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'Password is required')
});

const registerSchema = z
  .object({
    role: z.enum(['CUSTOMER', 'PROVIDER']),
    fullName: z.string().trim().min(2, 'Full name is required').max(80),
    email: emailField,
    phone: z
      .string()
      .trim()
      .regex(NEPALI_PHONE_REGEX, NEPALI_PHONE_MESSAGE)
      .optional()
      .or(z.literal('')),
    city: z.enum(CITIES).optional().or(z.literal('')),
    categoryId: z.string().optional().or(z.literal('')),
    experienceYears: z.coerce.number().int().min(0, 'Enter 0 or more').max(60, 'Enter 60 or less').optional(),
    bio: z.string().trim().max(1000).optional().or(z.literal('')),
    password: passwordField,
    confirmPassword: z.string()
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword']
  })
  .superRefine((data, ctx) => {
    if (data.role === 'PROVIDER') {
      if (!data.categoryId) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['categoryId'], message: 'Select your trade category' });
      if (!data.city) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['city'], message: 'City is required for providers' });
    }
  });

const otpSchema = z.object({
  code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit verification code')
});

const forgotSchema = z.object({ email: emailField });

const resetSchema = z
  .object({
    email: emailField,
    code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit reset code'),
    newPassword: passwordField,
    confirmPassword: z.string()
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword']
  });

function PasswordInput({ id, register, error, placeholder = '••••••••', autoComplete = 'current-password' }) {
  const [visible, setVisible] = useState(false);
  return (
    <>
      <div className="input-icon-wrap">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          className="form-control"
          placeholder={placeholder}
          autoComplete={autoComplete}
          {...register}
        />
        <button
          type="button"
          className="input-icon-btn"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? (
            <RiEyeOffLine className="h-5 w-5" aria-hidden="true" />
          ) : (
            <RiEyeLine className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>
      {error && (
        <div className="field-error" role="alert">
          {error}
        </div>
      )}
    </>
  );
}

function LoginForm({ onChallenge, onForgot, onRegister, initialEmail = '' }) {
  const { login } = useAuth();
  const [rootError, setRootError] = useState('');
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting }
  } = useForm({ resolver: zodResolver(loginSchema), defaultValues: { email: initialEmail, password: '' } });

  const onSubmit = async (values) => {
    setRootError('');
    try {
      const data = await login(values);
      onChallenge({ email: data.email, maskedEmail: data.maskedEmail, purpose: data.purpose || 'LOGIN', expiresInMinutes: data.expiresInMinutes });
    } catch (error) {
      setRootError(getApiError(error, 'Unable to sign in'));
      const details = getApiErrorDetails(error);
      Object.entries(details).forEach(([field, message]) => setError(field, { message }));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="mb-5 text-center">
        <div className="mb-1 flex justify-center text-royal-900 dark:text-blue-400" aria-hidden="true">
          <RiLockLine className="h-8 w-8" />
        </div>
        <h3 className="font-heading text-xl font-extrabold text-slate-900 dark:text-white">Welcome back to Saral Sewa</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Sign in with your password, then verify the email code we send you.</p>
      </div>
      {rootError && <div className="form-error-banner">{rootError}</div>}
      <FormField label="Email Address" htmlFor="login-email" error={errors.email?.message} required>
        <input id="login-email" type="email" className="form-control" placeholder="you@example.com" autoComplete="email" {...register('email')} />
      </FormField>
      <FormField label="Password" htmlFor="login-password" error={errors.password?.message} required>
        <PasswordInput id="login-password" register={register('password')} error={errors.password?.message} />
      </FormField>
      <div className="mb-4 flex justify-end">
        <button type="button" className="text-xs font-bold text-royal-900 underline dark:text-blue-400" onClick={onForgot}>
          Forgot password?
        </button>
      </div>
      <Button type="submit" loading={isSubmitting} className="w-full rounded-2xl py-3 text-sm font-bold">
        {isSubmitting ? 'Sending verification code...' : 'Continue →'}
      </Button>
      <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
        New to Saral Sewa?{' '}
        <button type="button" className="font-bold text-royal-900 underline dark:text-blue-400" onClick={onRegister}>
          Create an account
        </button>
      </p>
    </form>
  );
}

function RegisterForm({ onChallenge, onLogin }) {
  const { register: registerUser } = useAuth();
  const [rootError, setRootError] = useState('');
  const { data: categories = [] } = useQuery({ queryKey: queryKeys.categories, queryFn: fetchCategories });
  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      role: 'CUSTOMER',
      fullName: '',
      email: '',
      phone: '',
      city: '',
      categoryId: '',
      experienceYears: 0,
      bio: '',
      password: '',
      confirmPassword: ''
    }
  });

  const role = watch('role');

  const onSubmit = async (values) => {
    setRootError('');
    const payload = {
      fullName: values.fullName,
      email: values.email,
      phone: values.phone || '',
      city: values.city || '',
      role: values.role,
      password: values.password,
      ...(values.role === 'PROVIDER'
        ? {
            categoryId: values.categoryId,
            experienceYears: Number(values.experienceYears) || 0,
            bio: values.bio || ''
          }
        : {})
    };
    try {
      const data = await registerUser(payload);
      onChallenge({ email: data.email, maskedEmail: data.maskedEmail, purpose: 'REGISTER', expiresInMinutes: data.expiresInMinutes });
    } catch (error) {
      if (getApiErrorCode(error) === 'PENDING_VERIFICATION') {
        onChallenge({ email: payload.email, maskedEmail: payload.email, purpose: 'REGISTER', expiresInMinutes: 10, notice: getApiError(error) });
        return;
      }
      setRootError(getApiError(error, 'Unable to create account'));
      const details = getApiErrorDetails(error);
      Object.entries(details).forEach(([field, message]) => setError(field, { message }));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="mb-4 text-center">
        <div className="mb-1 flex justify-center text-royal-900 dark:text-blue-400" aria-hidden="true">
          <RiSparklingLine className="h-8 w-8" />
        </div>
        <h3 className="font-heading text-xl font-extrabold text-slate-900 dark:text-white">Create your Saral Sewa account</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Join as a customer or apply as a CTEVT technician.</p>
      </div>
      {rootError && <div className="form-error-banner">{rootError}</div>}

      <div className="mb-4 grid grid-cols-2 gap-2" role="group" aria-label="Account type">
        <button
          type="button"
          className={`rounded-xl border p-3 text-left transition-all ${role === 'CUSTOMER' ? 'border-royal-900 bg-blue-50 font-bold dark:bg-royal-950/60' : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800'}`}
          onClick={() => {
            const event = { target: { name: 'role', value: 'CUSTOMER' } };
            // Use native setter via hidden input registration below for reliability
            document.getElementById('role-customer')?.click();
            void event;
          }}
        >
          <div className="inline-flex items-center gap-1.5 text-sm">
            <RiHomeLine className="inline-icon" aria-hidden="true" /> Customer
          </div>
          <div className="text-[10px] font-normal text-slate-500 dark:text-slate-400">Book home services</div>
        </button>
        <button
          type="button"
          className={`rounded-xl border p-3 text-left transition-all ${role === 'PROVIDER' ? 'border-royal-900 bg-blue-50 font-bold dark:bg-royal-950/60' : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800'}`}
          onClick={() => document.getElementById('role-provider')?.click()}
        >
          <div className="inline-flex items-center gap-1.5 text-sm">
            <RiToolsLine className="inline-icon" aria-hidden="true" /> Technician
          </div>
          <div className="text-[10px] font-normal text-slate-500 dark:text-slate-400">Receive assigned jobs</div>
        </button>
        <input id="role-customer" type="radio" value="CUSTOMER" className="hidden" {...register('role')} />
        <input id="role-provider" type="radio" value="PROVIDER" className="hidden" {...register('role')} />
      </div>

      <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-2">
        <FormField label="Full Name" htmlFor="reg-name" error={errors.fullName?.message} required>
          <input id="reg-name" type="text" className="form-control" placeholder="Aarav Sharma" autoComplete="name" {...register('fullName')} />
        </FormField>
        <FormField label="Email Address" htmlFor="reg-email" error={errors.email?.message} required>
          <input id="reg-email" type="email" className="form-control" placeholder="you@example.com" autoComplete="email" {...register('email')} />
        </FormField>
        <FormField label="Mobile Number" htmlFor="reg-phone" error={errors.phone?.message}>
          <input id="reg-phone" type="tel" className="form-control" placeholder="98XXXXXXXX" autoComplete="tel" {...register('phone')} />
        </FormField>
        <FormField label="City" htmlFor="reg-city" error={errors.city?.message} required={role === 'PROVIDER'}>
          <select id="reg-city" className="form-control" {...register('city')}>
            <option value="">{role === 'PROVIDER' ? 'Select city' : 'Select city (optional)'}</option>
            {CITIES.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
        </FormField>
      </div>

      {role === 'PROVIDER' && (
        <div className="mb-2 rounded-2xl border border-blue-200 bg-blue-50/70 p-3 dark:border-blue-900 dark:bg-royal-950/40">
          <div className="mb-2 text-xs font-bold text-royal-900 dark:text-blue-300">Technician Application Details</div>
          <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-2">
            <FormField label="Trade Category" htmlFor="reg-category" error={errors.categoryId?.message} required>
              <select id="reg-category" className="form-control" {...register('categoryId')}>
                <option value="">Select trade</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Years of Experience" htmlFor="reg-exp" error={errors.experienceYears?.message}>
              <input id="reg-exp" type="number" min="0" max="60" className="form-control" {...register('experienceYears')} />
            </FormField>
          </div>
          <FormField label="Short Bio / Skills" htmlFor="reg-bio" error={errors.bio?.message}>
            <textarea id="reg-bio" rows="2" className="form-control" placeholder="Describe your experience and service areas..." {...register('bio')} />
          </FormField>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            New technician profiles start as <strong>Pending Approval</strong>. You will be able to add documents and slots after signing in, and an admin must approve your profile before you receive jobs.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-2">
        <FormField label="Password" htmlFor="reg-password" error={errors.password?.message} hint="At least 8 characters with a letter and number" required>
          <PasswordInput id="reg-password" register={register('password')} error={errors.password?.message} autoComplete="new-password" />
        </FormField>
        <FormField label="Confirm Password" htmlFor="reg-confirm" error={errors.confirmPassword?.message} required>
          <input id="reg-confirm" type="password" className="form-control" placeholder="Repeat password" autoComplete="new-password" {...register('confirmPassword')} />
        </FormField>
      </div>

      <Button type="submit" loading={isSubmitting} className="mt-2 w-full rounded-2xl py-3 text-sm font-bold">
        {isSubmitting ? 'Creating account...' : 'Create Account & Verify Email →'}
      </Button>
      <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
        Already have an account?{' '}
        <button type="button" className="font-bold text-royal-900 underline dark:text-blue-400" onClick={onLogin}>
          Sign in
        </button>
      </p>
    </form>
  );
}

function OtpForm({ challenge, onBack, onVerified }) {
  const { verifyOtp, resendOtp } = useAuth();
  const { showToast } = useToast();
  const [rootError, setRootError] = useState(challenge.notice || '');
  const [cooldown, setCooldown] = useState(0);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting }
  } = useForm({ resolver: zodResolver(otpSchema), defaultValues: { code: '' } });

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const onSubmit = async (values) => {
    setRootError('');
    try {
      const user = await verifyOtp({ email: challenge.email, purpose: challenge.purpose, code: values.code });
      onVerified(user);
    } catch (error) {
      setRootError(getApiError(error, 'Verification failed'));
    }
  };

  const handleResend = async () => {
    setRootError('');
    try {
      const data = await resendOtp({ email: challenge.email, purpose: challenge.purpose });
      setCooldown(30);
      reset({ code: '' });
      showToast(data.message || 'A new verification code has been sent.', 'success');
    } catch (error) {
      setRootError(getApiError(error, 'Unable to resend code'));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="mb-5 text-center">
        <div className="mb-1 flex justify-center text-royal-900 dark:text-blue-400" aria-hidden="true">
          <RiMailLine className="h-8 w-8" />
        </div>
        <h3 className="font-heading text-xl font-extrabold text-slate-900 dark:text-white">Enter your verification code</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          We sent a 6-digit code to <strong className="text-slate-700 dark:text-slate-200">{challenge.maskedEmail || challenge.email}</strong>.
          {challenge.expiresInMinutes ? ` It expires in ${challenge.expiresInMinutes} minutes.` : ''}
        </p>
      </div>
      {rootError && <div className="form-error-banner">{rootError}</div>}
      <FormField label="6-Digit Verification Code" htmlFor="otp-code" error={errors.code?.message} required>
        <input
          id="otp-code"
          type="text"
          inputMode="numeric"
          maxLength={6}
          autoComplete="one-time-code"
          className="form-control text-center font-mono text-2xl font-bold tracking-[0.45em]"
          placeholder="000000"
          {...register('code')}
        />
      </FormField>
      {import.meta.env.DEV && (
        <p className="form-hint mb-4 rounded-xl bg-slate-100 p-2 text-center dark:bg-slate-800">
          Local development: the OTP is printed in the API server console. You can also run <code>npm run otp:last</code> inside <code>server/</code>.
        </p>
      )}
      <Button type="submit" loading={isSubmitting} className="w-full rounded-2xl py-3 text-sm font-bold">
        {isSubmitting ? 'Verifying...' : 'Verify & Proceed ✓'}
      </Button>
      <div className="mt-4 flex items-center justify-between gap-2 text-xs">
        <button type="button" className="font-semibold text-slate-500 underline dark:text-slate-400" onClick={onBack}>
          ← Use another email
        </button>
        <button
          type="button"
          className="font-bold text-royal-900 underline disabled:cursor-not-allowed disabled:opacity-50 dark:text-blue-400"
          disabled={cooldown > 0}
          onClick={handleResend}
        >
          {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend OTP'}
        </button>
      </div>
    </form>
  );
}

function ForgotForm({ onSent, onLogin }) {
  const { forgotPassword } = useAuth();
  const [rootError, setRootError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm({ resolver: zodResolver(forgotSchema), defaultValues: { email: '' } });

  const onSubmit = async (values) => {
    setRootError('');
    try {
      await forgotPassword(values.email);
      onSent(values.email);
    } catch (error) {
      setRootError(getApiError(error, 'Unable to send reset code'));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="mb-5 text-center">
        <div className="mb-1 flex justify-center text-royal-900 dark:text-blue-400" aria-hidden="true">
          <RiKeyLine className="h-8 w-8" />
        </div>
        <h3 className="font-heading text-xl font-extrabold text-slate-900 dark:text-white">Reset your password</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Enter your account email and we will send a 6-digit reset code if the account exists.</p>
      </div>
      {rootError && <div className="form-error-banner">{rootError}</div>}
      <FormField label="Email Address" htmlFor="forgot-email" error={errors.email?.message} required>
        <input id="forgot-email" type="email" className="form-control" placeholder="you@example.com" autoComplete="email" {...register('email')} />
      </FormField>
      <Button type="submit" loading={isSubmitting} className="w-full rounded-2xl py-3 text-sm font-bold">
        {isSubmitting ? 'Sending...' : 'Send Reset Code →'}
      </Button>
      <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
        Remembered your password?{' '}
        <button type="button" className="font-bold text-royal-900 underline dark:text-blue-400" onClick={onLogin}>
          Back to sign in
        </button>
      </p>
    </form>
  );
}

function ResetForm({ initialEmail, onDone, onLogin }) {
  const { resetPassword } = useAuth();
  const [rootError, setRootError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: zodResolver(resetSchema),
    defaultValues: { email: initialEmail || '', code: '', newPassword: '', confirmPassword: '' }
  });

  const onSubmit = async (values) => {
    setRootError('');
    try {
      await resetPassword({ email: values.email, code: values.code, newPassword: values.newPassword });
      onDone(values.email);
    } catch (error) {
      setRootError(getApiError(error, 'Unable to reset password'));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="mb-5 text-center">
        <div className="mb-1 flex justify-center text-royal-900 dark:text-blue-400" aria-hidden="true">
          <RiShieldCheckLine className="h-8 w-8" />
        </div>
        <h3 className="font-heading text-xl font-extrabold text-slate-900 dark:text-white">Set a new password</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Enter the code from your email and choose a strong new password.</p>
      </div>
      {rootError && <div className="form-error-banner">{rootError}</div>}
      <FormField label="Email Address" htmlFor="reset-email" error={errors.email?.message} required>
        <input id="reset-email" type="email" className="form-control" autoComplete="email" {...register('email')} />
      </FormField>
      <FormField label="6-Digit Reset Code" htmlFor="reset-code" error={errors.code?.message} required>
        <input id="reset-code" type="text" inputMode="numeric" maxLength={6} className="form-control text-center font-mono text-xl font-bold tracking-[0.4em]" placeholder="000000" {...register('code')} />
      </FormField>
      <FormField label="New Password" htmlFor="reset-password" error={errors.newPassword?.message} hint="At least 8 characters with a letter and number" required>
        <PasswordInput id="reset-password" register={register('newPassword')} error={errors.newPassword?.message} autoComplete="new-password" />
      </FormField>
      <FormField label="Confirm New Password" htmlFor="reset-confirm" error={errors.confirmPassword?.message} required>
        <input id="reset-confirm" type="password" className="form-control" placeholder="Repeat new password" autoComplete="new-password" {...register('confirmPassword')} />
      </FormField>
      <Button type="submit" loading={isSubmitting} className="w-full rounded-2xl py-3 text-sm font-bold">
        {isSubmitting ? 'Resetting password...' : 'Reset Password ✓'}
      </Button>
      <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
        <button type="button" className="font-bold text-royal-900 underline dark:text-blue-400" onClick={onLogin}>
          Back to sign in
        </button>
      </p>
    </form>
  );
}

export default function AuthModal() {
  const { authModal, closeAuth } = useModal();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const [step, setStep] = useState('LOGIN');
  const [prefillEmail, setPrefillEmail] = useState('');
  const [challenge, setChallenge] = useState(null);

  useEffect(() => {
    if (!authModal.open) return;
    setStep(authModal.mode || 'LOGIN');
    setPrefillEmail(authModal.email || '');
    setChallenge(null);
  }, [authModal.open, authModal.mode, authModal.email]);

  const handleVerified = (user) => {
    closeAuth();
    queryClient.invalidateQueries();
    showToast(`Welcome, ${user.fullName?.split(' ')[0] || 'friend'}!`, 'success');
    const from = location.state?.from;
    navigate(from || homePathForRole(user.role), { replace: true });
  };

  const titles = {
    LOGIN: 'Sign In',
    REGISTER: 'Create Account',
    OTP: 'Email Verification',
    FORGOT: 'Forgot Password',
    RESET: 'Reset Password'
  };

  return (
    <Modal
      open={authModal.open}
      onClose={closeAuth}
      title={titles[step] || 'Account'}
      subtitle="Secure access to your Saral Sewa account"
      maxWidth="max-w-lg"
    >
      {step === 'LOGIN' && (
        <LoginForm
          initialEmail={prefillEmail}
          onChallenge={(data) => {
            setChallenge(data);
            setStep('OTP');
          }}
          onForgot={() => setStep('FORGOT')}
          onRegister={() => setStep('REGISTER')}
        />
      )}
      {step === 'REGISTER' && (
        <RegisterForm
          onChallenge={(data) => {
            setChallenge(data);
            setStep('OTP');
          }}
          onLogin={() => setStep('LOGIN')}
        />
      )}
      {step === 'OTP' && challenge && (
        <OtpForm
          challenge={challenge}
          onBack={() => setStep(challenge.purpose === 'REGISTER' ? 'REGISTER' : 'LOGIN')}
          onVerified={handleVerified}
        />
      )}
      {step === 'FORGOT' && (
        <ForgotForm
          onSent={(email) => {
            setPrefillEmail(email);
            setStep('RESET');
            showToast('If an active account exists for this email, a reset code has been sent.', 'info');
          }}
          onLogin={() => setStep('LOGIN')}
        />
      )}
      {step === 'RESET' && (
        <ResetForm
          initialEmail={prefillEmail}
          onDone={(email) => {
            setPrefillEmail(email);
            setStep('LOGIN');
            showToast('Password reset successfully. Please sign in with your new password.', 'success');
          }}
          onLogin={() => setStep('LOGIN')}
        />
      )}
    </Modal>
  );
}
