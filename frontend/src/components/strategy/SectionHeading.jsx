export default function SectionHeading({ children, id }) {
  return (
    <h3
      id={id}
      className="mb-4 text-[14px] font-semibold leading-5 tracking-wide text-[#F1F5F9]"
    >
      {children}
    </h3>
  )
}
