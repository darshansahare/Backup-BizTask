const VARIANT_CLASSES = {
  primary:
    'border border-[#292929] bg-[#292929] text-white hover:bg-[#3A3A3A] hover:border-[#3A3A3A]',
  secondary:
    'border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] hover:bg-[#EFEEEC] hover:border-[#292929]',
  outline:
    'border border-[#E4E1E0] bg-white text-[#292929] hover:border-[#292929] hover:bg-[#F8F8F6]',
  destructive:
    'border border-[#E9C1C1] bg-white text-[#8E2A2A] hover:bg-[#FBE4E4]/70',
  'destructive-solid':
    'border border-[#8E2A2A] bg-[#8E2A2A] text-white hover:bg-[#742020]',
  success:
    'border border-[#C3DEC9] bg-[#D7E8DC] text-[#1F4A2E] hover:bg-[#C6DEC9]',
  'success-solid':
    'border border-[#1F4A2E] bg-[#1F4A2E] text-white hover:bg-[#173822]',
  icon:
    'border border-[#E4E1E0] bg-[#F8F8F6] text-[#292929] hover:bg-[#E4E1E0]/75',
};

const SIZE_CLASSES = {
  sm: 'h-[32px] px-3 text-[12px] rounded-[6px]',
  md: 'h-[38px] px-4 text-[13px] rounded-[8px]',
  lg: 'h-[42px] px-5 text-[14px] rounded-[8px]',
  icon: 'h-9 w-9 p-0 rounded-[8px]',
  'icon-sm': 'h-8 w-8 p-0 rounded-[6px]',
};

/**
 * Standardized rectangular SaaS button component across BizTask portals.
 */
export default function Button({
  type = 'button',
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  children,
  ...rest
}) {
  const variantCls = VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary;
  const sizeCls =
    variant === 'icon' && size === 'md'
      ? SIZE_CLASSES.icon
      : SIZE_CLASSES[size] || SIZE_CLASSES.md;

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={[
        'inline-flex items-center justify-center gap-1.5 font-medium transition-colors duration-150',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#292929]',
        'disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer',
        variantCls,
        sizeCls,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </button>
  );
}
