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
      .regex(/^(\+?977[-\s]?)?9\d{8}$/, 'Enter a valid Nepali mobile number (e.g. 98XXXXXXXX)')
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
          {visible ? '🙈' : '👁️'}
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
        <div className="text-3xl mb-1">🔐</div>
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
        <div className="text-3xl mb-1">✨</div>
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
          <div className="text-sm">🏠 Customer</div>
          <div className="text-[10px] font-normal text-slate-500 dark:text-slate-400">Book home services</div>
        </button>
        <button
          type="button"
          className={`rounded-xl border p-3 text-left transition-all ${role === 'PROVIDER' ? 'border-royal-900 bg-blue-50 font-bold dark:bg-royal-950/60' : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800'}`}
          onClick={() => document.getElementById('role-provider')?.click()}
        >
          <div className="text-sm">🛠️ Technician</div>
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
                    {category.icon} {category.name}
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
