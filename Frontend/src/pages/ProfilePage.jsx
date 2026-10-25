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

const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(80),
  phone: z
    .string()
    .trim()
    .regex(/^(\+?977[-\s]?)?9\d{8}$/, 'Enter a valid Nepali mobile number (e.g. 98XXXXXXXX)')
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
