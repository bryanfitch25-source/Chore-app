// Explicit class map so Tailwind's scanner can see every class (no dynamic string building).
export const COLOR_OPTIONS = ['indigo', 'rose', 'emerald', 'amber', 'sky', 'violet'] as const
export type ColorName = (typeof COLOR_OPTIONS)[number]

export const colorClasses: Record<ColorName, { bg: string; text: string; ring: string; solid: string }> = {
  indigo: { bg: 'bg-indigo-100 dark:bg-indigo-900/40', text: 'text-indigo-700 dark:text-indigo-300', ring: 'ring-indigo-400', solid: 'bg-indigo-500' },
  rose: { bg: 'bg-rose-100 dark:bg-rose-900/40', text: 'text-rose-700 dark:text-rose-300', ring: 'ring-rose-400', solid: 'bg-rose-500' },
  emerald: { bg: 'bg-emerald-100 dark:bg-emerald-900/40', text: 'text-emerald-700 dark:text-emerald-300', ring: 'ring-emerald-400', solid: 'bg-emerald-500' },
  amber: { bg: 'bg-amber-100 dark:bg-amber-900/40', text: 'text-amber-700 dark:text-amber-300', ring: 'ring-amber-400', solid: 'bg-amber-500' },
  sky: { bg: 'bg-sky-100 dark:bg-sky-900/40', text: 'text-sky-700 dark:text-sky-300', ring: 'ring-sky-400', solid: 'bg-sky-500' },
  violet: { bg: 'bg-violet-100 dark:bg-violet-900/40', text: 'text-violet-700 dark:text-violet-300', ring: 'ring-violet-400', solid: 'bg-violet-500' },
}

export function colorFor(name: string) {
  return colorClasses[(name as ColorName) in colorClasses ? (name as ColorName) : 'indigo']
}
