import { HTMLAttributes } from "react";

type Props = HTMLAttributes<HTMLSpanElement> & {
  variant?: "outline" | "accent";
};

export function Badge({ variant = "outline", className, ...rest }: Props) {
  const cls = `luxury-badge luxury-badge--${variant} ${className ?? ""}`.trim();
  return <span className={cls} {...rest} />;
}
