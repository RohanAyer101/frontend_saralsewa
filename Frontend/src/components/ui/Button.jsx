import { RiLoader4Line } from 'react-icons/ri';

export default function Button({
  children,
  type = 'button',
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  ...props
}) {
  const variantClass =
    variant === 'outline' ? 'btn-outline' : variant === 'danger' ? 'btn-danger' : 'btn-primary';
  const sizeClass = size === 'sm' ? 'btn-sm' : size === 'lg' ? 'btn-lg' : '';
  return (
    <button
      type={type}
      className={`btn ${variantClass} ${sizeClass} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <RiLoader4Line className="inline-icon animate-spin" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}
