import * as React from "react"

import { cn } from "@/lib/utils"

function Input({
  className,
  type,
  onKeyDown,
  onWheel,
  ...props
}) {
  // Block arrow keys for number inputs to prevent accidental value changes
  const handleKeyDown = (e) => {
    if (type === 'number' && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault()
    }
    // Call original onKeyDown if provided
    if (onKeyDown) {
      onKeyDown(e)
    }
  }

  // Block scroll wheel for number inputs to prevent accidental value changes
  const handleWheel = (e) => {
    if (type === 'number') {
      e.target.blur() // Remove focus to prevent value change
    }
    // Call original onWheel if provided
    if (onWheel) {
      onWheel(e)
    }
  }

  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "erp-control-surface file:text-foreground placeholder:text-muted-foreground/90 selection:bg-primary selection:text-primary-foreground dark:bg-input/30 h-10 w-full min-w-0 rounded-lg border border-input bg-card px-3.5 py-2 text-[0.95rem] shadow-sm shadow-slate-950/5 transition-[color,box-shadow,border-color,background-color] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-60 disabled:bg-slate-100 md:text-sm",
        "focus-visible:border-ring focus-visible:ring-ring/35 focus-visible:ring-[3px]",
        "aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
        // Hide number input spinners
        "[&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none [-moz-appearance:textfield]",
        className
      )}
      onKeyDown={handleKeyDown}
      onWheel={handleWheel}
      {...props} />
  );
}

export { Input }
