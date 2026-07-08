export function Separator({ opacity = 0.18, style }: { opacity?: number; style?: React.CSSProperties }) {
  return <div style={{ height: "0.5px", background: "var(--hairline)", opacity, ...style }} />;
}
