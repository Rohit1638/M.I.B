export default function Chip({ children, muted = false, title }) {
  const label = children == null || children === '' ? '—' : children
  return (
    <span
      title={title || (typeof label === 'string' ? label : undefined)}
      className={`inline-flex max-w-full items-center rounded-full px-3 py-1 text-[13px] font-medium leading-5
        ${muted
          ? 'bg-white/[0.04] text-[#94A3B8] border border-white/[0.08]'
          : 'bg-white/[0.06] text-[#F1F5F9] border border-white/[0.08]'
        }`}
    >
      <span className="truncate">{label}</span>
    </span>
  )
}
