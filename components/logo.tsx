/** The house with a heart in it. */
export function Logo({ size = 20 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path
        d="M3.2 10.6 12 3.4l8.8 7.2V19a2 2 0 0 1-2 2H5.2a2 2 0 0 1-2-2z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        fill="var(--brand)"
        d="M12 17.7s-3.7-2.200-3.700-4.700a2 2 0 0 1 3.700-1.100 2 2 0 0 1 3.700 1.100c0 2.500-3.700 4.700-3.700 4.700z"
      />
    </svg>
  );
}
