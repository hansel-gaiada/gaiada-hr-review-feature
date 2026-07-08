export function avg(values: number[]): number {
  if (!values.length) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function fmt(value: number): string {
  return value.toFixed(1);
}

export function delta(current: number, previous: number | undefined): string {
  if (previous == null) return "";
  const d = current - previous;
  return (d >= 0 ? "+" : "−") + fmt(Math.abs(d)) + " vs previous cycle";
}

/** Averages one or more per-competency arrays (self/peer/mgmt) into a single profile. */
export function averageProfiles(profiles: number[][]): number[] {
  if (!profiles.length) return [];
  const n = profiles[0].length;
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    out.push(avg(profiles.map((p) => p[i])));
  }
  return out;
}

export function rankStrengthsAndGrowths<T extends { value: number }>(items: T[], count = 2) {
  const ranked = [...items].sort((a, b) => b.value - a.value);
  return {
    strengths: ranked.slice(0, count),
    growths: ranked.slice(-count).reverse(),
  };
}
