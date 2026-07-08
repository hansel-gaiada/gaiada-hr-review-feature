"use client";

import { ButtonHTMLAttributes, forwardRef } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "ghost" | "solid";
  size?: "sm" | "md";
};

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { variant = "ghost", size = "md", className, ...rest },
  ref
) {
  const cls = `luxury-btn luxury-btn--${size} luxury-btn--${variant} ${className ?? ""}`.trim();
  return <button ref={ref} className={cls} {...rest} />;
});
