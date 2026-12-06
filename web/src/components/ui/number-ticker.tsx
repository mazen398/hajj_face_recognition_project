import { useEffect, useRef, type ComponentPropsWithoutRef } from "react"
import { animate, useReducedMotion } from "motion/react"

import { numberLocale } from "@/i18n"
import { cn } from "@/lib/utils"

interface NumberTickerProps extends ComponentPropsWithoutRef<"span"> {
  value: number
  startValue?: number
  direction?: "up" | "down"
  delay?: number
  decimalPlaces?: number
  /** Seconds the count takes. The figure always ends on the exact target. */
  duration?: number
}

/**
 * Magic UI NumberTicker, adapted for measured figures: the original slow spring showed
 * intermediate values for several seconds and never finished when animation frames
 * stalled (background tab). This version is a fixed-duration tween, a timer writes the
 * exact final value regardless of frames, and reduced motion shows the value at once.
 * It starts on mount, not on entering the viewport, so a figure can never be left at 0.
 */
export function NumberTicker({
  value,
  startValue = 0,
  direction = "up",
  delay = 0,
  className,
  decimalPlaces = 0,
  duration = 0.9,
  ...props
}: NumberTickerProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const reduceMotion = useReducedMotion()
  const from = direction === "down" ? value : startValue
  const to = direction === "down" ? startValue : value
  // The number currently painted, so a changed target rolls on from where it stands.
  const current = useRef(from)

  const format = (n: number) =>
    Intl.NumberFormat(numberLocale(), {
      minimumFractionDigits: decimalPlaces,
      maximumFractionDigits: decimalPlaces,
    }).format(Number(n.toFixed(decimalPlaces)))

  useEffect(() => {
    const paint = (n: number) => {
      current.current = n
      if (ref.current) ref.current.textContent = format(n)
    }
    if (reduceMotion) {
      paint(to)
      return
    }
    let controls: ReturnType<typeof animate> | null = null
    const start = setTimeout(() => {
      controls = animate(current.current, to, {
        duration,
        ease: [0.16, 1, 0.3, 1],
        onUpdate: paint,
      })
    }, delay * 1000)
    // Lands on the exact figure even if no animation frame ever runs.
    const settle = setTimeout(() => {
      controls?.stop()
      paint(to)
    }, (delay + duration) * 1000 + 80)
    return () => {
      clearTimeout(start)
      clearTimeout(settle)
      controls?.stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to, delay, duration, decimalPlaces, reduceMotion])

  return (
    <span
      ref={ref}
      // A figure is a left-to-right island: Western digits, Latin face, sign on the left
      dir="ltr"
      className={cn("inline-block tabular-nums", className)}
      {...props}
    >
      {format(from)}
    </span>
  )
}
