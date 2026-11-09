import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Spinner from '../../components/ui/Spinner.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import ReasonModal from '../../components/ui/ReasonModal.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { fetchAdminDocuments, verifyDocument } from './adminApi.js';
import { openPrivateDocument } from '../providers/providersApi.js';
import { APPROVAL_STATUS, DOCUMENT_STATUS, DOCUMENT_TYPE_LABELS } from '../../lib/constants.js';
import { formatDate, formatFileSize } from '../../lib/formatters.js';
import { getApiError } from '../../lib/errors.js';
import { queryKeys } from '../../lib/queryKeys.js';

export default function AdminDocuments() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const confirm = useConfirm();

  const [status, setStatus] = useState('PENDING');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);

  const params = { page, limit: 12 };
  if (status) params.status = status;
  if (search.trim()) params.search = search.trim();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: queryKeys.adminDocuments(params),
    queryFn: () => fetchAdminDocuments(params)
  });

  const items = data?.items || [];

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-documents'] });
    queryClient.invalidateQueries({ queryKey: queryKeys.adminStats });
    queryClient.invalidateQueries({ queryKey: ['admin-providers'] });
  };

  const verify = async (document) => {
    const ok = await confirm({
      title: 'Verify this document?',
      message: `${document.originalName} from ${document.provider?.fullName} will be marked Verified. If it is a CTEVT license, the provider becomes CTEVT Verified.`,
      confirmLabel: 'Verify Document'
    });
    if (!ok) return;
    setBusyId(document.id);
    try {
      await verifyDocument({ id: document.id, verificationStatus: 'VERIFIED' });
      await refresh();
      showToast('Document verified.', 'success');
    } catch (err) {
      showToast(getApiError(err, 'Unable to verify document'), 'danger');
    } finally {
      setBusyId(null);
    }
  };

  const submitReject = async (note) => {
    if (!rejectTarget) return;
    setBusyId(rejectTarget.id);
    try {
      await verifyDocument({ id: rejectTarget.id, verificationStatus: 'REJECTED', note });
      await refresh();
      showToast('Document rejected.', 'success');
      setRejectTarget(null);
    } catch (err) {
      showToast(getApiError(err, 'Unable to reject document'), 'danger');
    } finally {
      setBusyId(null);
    }
  };

  const view = async (document) => {
    try {
      await openPrivateDocument(document.id);
    } catch (err) {
      showToast(getApiError(err, 'Unable to open document'), 'danger');
    }
  };

  return (
    <div className="fade-in">
      <div className="mb-4 flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800/90 md:flex-row md:items-center">
        <input
          type="search"
          className="form-control flex-1"
          placeholder="Search by file name, provider name or email..."
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
        <select
