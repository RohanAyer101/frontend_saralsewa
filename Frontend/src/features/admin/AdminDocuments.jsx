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
import {
  RiCheckLine,
  RiEyeLine,
  RiFileTextLine,
  RiMapPinLine,
  RiUserStarLine
} from 'react-icons/ri';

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
          className="form-control md:w-48"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
          aria-label="Filter by verification status"
        >
          <option value="">All Documents</option>
          <option value="PENDING">Pending Review</option>
          <option value="VERIFIED">Verified</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </div>

      {isLoading && <Spinner label="Loading documents..." />}
      {isError && <div className="form-error-banner">{getApiError(error, 'Unable to load documents')}</div>}
      {!isLoading && !isError && items.length === 0 && (
        <EmptyState icon={<RiFileTextLine />} title="No documents in this view" description="Provider verification documents will appear here." />
      )}

      <div className="space-y-3">
        {items.map((document) => {
          const statusMeta = DOCUMENT_STATUS[document.verificationStatus] || { label: document.verificationStatus, badge: 'info' };
          const approval = APPROVAL_STATUS[document.provider?.approvalStatus] || { label: document.provider?.approvalStatus, badge: 'info' };
          return (
            <article
              key={document.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800/90"
            >
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-800 dark:text-slate-100">{document.originalName}</span>
                    <span className={`badge badge-${statusMeta.badge}`}>{statusMeta.label}</span>
                    <span className="badge badge-info">{DOCUMENT_TYPE_LABELS[document.type] || document.type}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-1 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <RiUserStarLine className="inline-icon" aria-hidden="true" /> {document.provider?.fullName} ({document.provider?.categoryName})
                    </span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <RiMapPinLine className="inline-icon" aria-hidden="true" /> {document.provider?.city || 'Nepal'}
                    </span>
                    <span>•</span>
                    <span>{document.provider?.email}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                    <span>
                      {formatFileSize(document.size)} • Uploaded {formatDate(document.createdAt)}
                    </span>
                    <span className={`badge badge-${approval.badge}`}>Provider: {approval.label}</span>
                  </div>
                  {document.reviewNote && (
                    <div className="mt-1.5 text-xs text-red-600 dark:text-red-400">Reviewer note: {document.reviewNote}</div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => view(document)}>
                    <RiEyeLine className="inline-icon" aria-hidden="true" /> View File
                  </button>
                  {document.verificationStatus !== 'VERIFIED' && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={busyId === document.id}
                      onClick={() => verify(document)}
                    >
                      <RiCheckLine className="inline-icon" aria-hidden="true" /> Verify
                    </button>
                  )}
                  {document.verificationStatus !== 'REJECTED' && (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      disabled={busyId === document.id}
                      onClick={() => setRejectTarget(document)}
                    >
                      Reject
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <Pagination pagination={data?.pagination} onPageChange={setPage} />

      <ReasonModal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={`Reject ${rejectTarget?.originalName || 'document'}?`}
        description="The provider will be notified with your note and asked to upload a valid document."
        label="Rejection Reason"
        placeholder="e.g. The license number is not legible. Please upload a clearer scan."
        confirmLabel="Reject Document"
        danger
        loading={Boolean(rejectTarget && busyId === rejectTarget.id)}
        onConfirm={submitReject}
      />
    </div>
  );
}
