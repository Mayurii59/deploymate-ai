export function Card({ children, className = '', ...props }) {
  return (
    <div
      className={`rounded-xl border border-border bg-surface/95 p-5 shadow-panel ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
