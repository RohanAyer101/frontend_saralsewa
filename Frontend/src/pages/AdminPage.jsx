import { useState } from 'react';
import PageHeader from '../components/ui/PageHeader.jsx';
import AdminOverview from '../features/admin/AdminOverview.jsx';
import AdminUsers from '../features/admin/AdminUsers.jsx';
import AdminProviders from '../features/admin/AdminProviders.jsx';
import AdminBookings from '../features/admin/AdminBookings.jsx';
import AdminReviews from '../features/admin/AdminReviews.jsx';
import AdminDocuments from '../features/admin/AdminDocuments.jsx';
import AdminCatalog from '../features/admin/AdminCatalog.jsx';
import AdminSystem from '../features/admin/AdminSystem.jsx';
import {
  RiCalendarLine,
  RiDashboardLine,
  RiFileList3Line,
  RiFileTextLine,
  RiFolderOpenLine,
  RiShieldKeyholeLine,
  RiStarFill,
  RiTeamLine,
  RiUserStarLine
} from 'react-icons/ri';

const TAB_ICON = 'inline-icon';

const TABS = [
  {
    key: 'overview',
    label: (
      <>
        <RiDashboardLine className={TAB_ICON} aria-hidden="true" /> Overview
      </>
    ),
    description: 'Platform KPIs, category activity and latest bookings.'
  },
  {
    key: 'users',
    label: (
      <>
        <RiTeamLine className={TAB_ICON} aria-hidden="true" /> Users
      </>
    ),
    description: 'View all accounts and block or reactivate non-admin users.'
  },
  {
    key: 'providers',
    label: (
      <>
        <RiUserStarLine className={TAB_ICON} aria-hidden="true" /> Providers
      </>
    ),
    description: 'Review technician applications and approve or reject profiles.'
  },
  {
    key: 'bookings',
    label: (
      <>
        <RiCalendarLine className={TAB_ICON} aria-hidden="true" /> Bookings
      </>
    ),
    description: 'Govern all bookings: search, force-complete or cancel active jobs.'
  },
  {
    key: 'documents',
    label: (
      <>
        <RiFileTextLine className={TAB_ICON} aria-hidden="true" /> Documents
      </>
    ),
    description: 'Open private verification documents and verify or reject them.'
  },
  {
    key: 'reviews',
    label: (
      <>
        <RiStarFill className={TAB_ICON} aria-hidden="true" /> Reviews
      </>
    ),
    description: 'Moderate customer reviews shown on public technician profiles.'
  },
  {
    key: 'catalog',
    label: (
      <>
        <RiFolderOpenLine className={TAB_ICON} aria-hidden="true" /> Catalog
      </>
    ),
    description: 'Manage service categories and standardized service pricing.'
  },
  {
    key: 'system',
    label: (
      <>
        <RiFileList3Line className={TAB_ICON} aria-hidden="true" /> Audit &amp; Exports
      </>
    ),
    description: 'Download platform data and inspect the administrative audit trail.'
  }
];

export default function AdminPage() {
  const [tab, setTab] = useState('overview');
  const activeTab = TABS.find((item) => item.key === tab) || TABS[0];

  return (
    <div className="container mx-auto max-w-6xl px-4 py-8">
      <PageHeader
        eyebrow="Platform Administration"
        title={
          <span className="inline-flex items-center gap-2">
            <RiShieldKeyholeLine className="h-6 w-6 text-royal-900 dark:text-blue-400" aria-hidden="true" />
            Admin Management Console
          </span>
        }
        description="Secure, permission-controlled administration for the Saral Sewa marketplace."
      />

      <div className="mb-3 rounded-2xl border border-royal-900/20 bg-blue-50/70 px-4 py-3 text-xs text-royal-900 dark:border-blue-900 dark:bg-royal-950/40 dark:text-blue-200">
        <strong>Administrator session.</strong> All actions on this console are enforced by server-side permissions,
        ownership rules and recorded in the audit trail. {activeTab.description}
      </div>

      <div className="tab-scroll" role="tablist" aria-label="Admin console sections">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            className={`tab-btn ${tab === item.key ? 'active' : ''}`}
            onClick={() => setTab(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && <AdminOverview onGoTo={setTab} />}
      {tab === 'users' && <AdminUsers />}
      {tab === 'providers' && <AdminProviders />}
      {tab === 'bookings' && <AdminBookings />}
      {tab === 'documents' && <AdminDocuments />}
      {tab === 'reviews' && <AdminReviews />}
      {tab === 'catalog' && <AdminCatalog />}
      {tab === 'system' && <AdminSystem />}
    </div>
  );
}
