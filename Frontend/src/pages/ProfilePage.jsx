import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import PageHeader from '../components/ui/PageHeader.jsx';
import FormField from '../components/ui/FormField.jsx';
import Button from '../components/ui/Button.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { updateOwnProfile } from '../features/profile/usersApi.js';
import { CITIES, ROLE_LABELS } from '../lib/constants.js';
import { getApiError, getApiErrorDetails } from '../lib/errors.js';
import { initials } from '../lib/formatters.js';
import { NEPALI_PHONE_MESSAGE, NEPALI_PHONE_REGEX } from '../lib/validators.js';
import { RiUserLine } from 'react-icons/ri';

const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(80),
  phone: z
    .string()
    .trim()
    .regex(NEPALI_PHONE_REGEX, NEPALI_PHONE_MESSAGE)
    .optional()
    .or(z.literal('')),
  city: z.enum(CITIES).optional().or(z.literal(''))
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Za-z]/, 'Password must include a letter')
      .regex(/\d/, 'Password must include a number'),
    confirmPassword: z.string()
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword']
  });

export default function ProfilePage() {
  const { user, updateUser, changePassword } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [profileError, setProfileError] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const profileForm = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: user?.fullName || '',
      phone: user?.phone || '',
      city: user?.city || ''
    }
  });

  useEffect(() => {
    profileForm.reset({
      fullName: user?.fullName || '',
      phone: user?.phone || '',
      city: user?.city || ''
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const passwordForm = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' }
  });

  const onProfileSubmit = async (values) => {
    setProfileError('');
    try {
      const updated = await updateOwnProfile({
        fullName: values.fullName,
        phone: values.phone || '',
        city: values.city || ''
      });
      updateUser(updated);
      queryClient.invalidateQueries({ queryKey: ['provider-dashboard'] });
      showToast('Profile updated successfully.', 'success');
    } catch (error) {
      setProfileError(getApiError(error, 'Unable to update profile'));
      const details = getApiErrorDetails(error);
      Object.entries(details).forEach(([field, message]) => profileForm.setError(field, { message }));
    }
  };

  const onPasswordSubmit = async (values) => {
    setPasswordError('');
    try {
      await changePassword({ currentPassword: values.currentPassword, newPassword: values.newPassword });
      showToast('Password changed. Please sign in again with your new password.', 'success');
      navigate('/', { replace: true });
    } catch (error) {
      setPasswordError(getApiError(error, 'Unable to change password'));
      const details = getApiErrorDetails(error);
      Object.entries(details).forEach(([field, message]) => passwordForm.setError(field, { message }));
    }
  };

  if (!user) return null;

  return (
    <div className="container mx-auto max-w-4xl px-4 py-8">
      <PageHeader
        eyebrow="Account"
        title={
          <span className="inline-flex items-center gap-2">
            <RiUserLine className="h-6 w-6 text-royal-900 dark:text-blue-400" aria-hidden="true" />
            Profile &amp; Settings
          </span>
        }
        description="Manage your personal details and account security."
      />

      <div className="mb-6 flex flex-col items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800/90 sm:flex-row sm:items-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-royal-900 text-xl font-black text-white">
          {initials(user.fullName)}
        </div>
        <div className="flex-1">
          <div className="font-heading text-xl font-extrabold text-slate-900 dark:text-white">{user.fullName}</div>
          <div className="text-sm text-slate-500 dark:text-slate-400">{user.email}</div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <span className="badge badge-info">{ROLE_LABELS[user.role] || user.role}</span>
            {user.emailVerified && <span className="badge badge-success">✓ Email verified</span>}
            {user.providerProfile && (
              <span className={`badge ${user.providerProfile.approvalStatus === 'APPROVED' ? 'badge-success' : user.providerProfile.approvalStatus === 'REJECTED' ? 'badge-danger' : 'badge-warning'}`}>
                {user.providerProfile.categoryName} • {user.providerProfile.approvalStatus.replace('_', ' ')}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800/90">
          <h2 className="mb-4 font-heading text-lg font-extrabold text-slate-900 dark:text-white">Personal Information</h2>
          <form onSubmit={profileForm.handleSubmit(onProfileSubmit)} noValidate>
            {profileError && <div className="form-error-banner">{profileError}</div>}
            <FormField label="Full Name" htmlFor="profile-name" error={profileForm.formState.errors.fullName?.message} required>
              <input id="profile-name" type="text" className="form-control" autoComplete="name" {...profileForm.register('fullName')} />
            </FormField>
            <FormField label="Email Address" htmlFor="profile-email" hint="Email is used for sign-in and cannot be changed here.">
              <input id="profile-email" type="email" className="form-control opacity-70" value={user.email} readOnly disabled />
            </FormField>
            <FormField label="Mobile Number" htmlFor="profile-phone" error={profileForm.formState.errors.phone?.message}>
              <input id="profile-phone" type="tel" className="form-control" placeholder="98XXXXXXXX" autoComplete="tel" {...profileForm.register('phone')} />
            </FormField>
            <FormField label="City" htmlFor="profile-city" error={profileForm.formState.errors.city?.message}>
              <select id="profile-city" className="form-control" {...profileForm.register('city')}>
                <option value="">Select city</option>
                {CITIES.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </FormField>
            <Button type="submit" loading={profileForm.formState.isSubmitting}>
              Save Changes
            </Button>
          </form>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800/90">
          <h2 className="mb-1 font-heading text-lg font-extrabold text-slate-900 dark:text-white">Change Password</h2>
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            Changing your password signs you out of all devices, including this one.
          </p>
          <form onSubmit={passwordForm.handleSubmit(onPasswordSubmit)} noValidate>
            {passwordError && <div className="form-error-banner">{passwordError}</div>}
            <FormField label="Current Password" htmlFor="current-password" error={passwordForm.formState.errors.currentPassword?.message} required>
              <input id="current-password" type="password" className="form-control" autoComplete="current-password" {...passwordForm.register('currentPassword')} />
            </FormField>
            <FormField
              label="New Password"
              htmlFor="new-password"
              error={passwordForm.formState.errors.newPassword?.message}
              hint="At least 8 characters with a letter and a number"
              required
            >
              <input id="new-password" type="password" className="form-control" autoComplete="new-password" {...passwordForm.register('newPassword')} />
            </FormField>
            <FormField label="Confirm New Password" htmlFor="confirm-password" error={passwordForm.formState.errors.confirmPassword?.message} required>
              <input id="confirm-password" type="password" className="form-control" autoComplete="new-password" {...passwordForm.register('confirmPassword')} />
            </FormField>
            <Button type="submit" variant="outline" loading={passwordForm.formState.isSubmitting}>
              Update Password
            </Button>
          </form>
        </section>
      </div>
    </div>
  );
}
