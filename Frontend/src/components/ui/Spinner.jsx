export default function Spinner({ label = 'Loading...', className = '' }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 py-10 ${className}`} role="status">
      <div className="h-8 w-8 rounded-full border-4 border-blue-100 border-t-royal-900 animate-spin" />
      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</span>
    </div>
  );
}
