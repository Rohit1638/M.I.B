export default function StrategyCard({
  label,
  icon: Icon,
  accent = '#F1F5F9',
  children,
  className = '',
}) {
  return (
    <article
      className={`rounded-2xl border border-white/[0.08] bg-[#1A2336] p-6
                  transition-[border-color] duration-150 hover:border-white/20 ${className}`}
    >
      {label && (
        <div className="mb-4 flex items-center gap-2">
          {Icon && (
            <Icon
              size={16}
              strokeWidth={2}
              className="flex-shrink-0"
              style={{ color: accent }}
              aria-hidden="true"
            />
          )}
          <h4 className="text-[14px] font-semibold leading-5" style={{ color: accent }}>
            {label}
          </h4>
        </div>
      )}
      {children}
    </article>
  )
}
