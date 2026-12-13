/** The Journey Atlas mark. A small globe with a dotted route ending in a stop. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="11" fill="#17406b" />
      <path d="M9 12c3-3 6-2 8 0s1 4-1 5-4 3-5 5c-3-2-4-7-2-10z" fill="#3f8f5e" />
      <path
        d="M5 23c5 4 13 3 20-7"
        fill="none"
        stroke="#f2b04c"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeDasharray="1.2 3"
      />
      <circle cx="26" cy="15.5" r="2.2" fill="#f2b04c" />
    </svg>
  );
}
