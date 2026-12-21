import { RiInboxLine } from 'react-icons/ri';

export default function EmptyState({ icon, title, description, action }) {
  return (
    <div className="text-center py-12 px-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700">
      <div className="mb-2 flex justify-center text-3xl text-slate-400 dark:text-slate-500">
        {icon || <RiInboxLine aria-hidden="true" />}
      </div>
      <div className="font-bold text-slate-700 dark:text-slate-200">{title}</div>
      {description && <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
