export type Compound = "SOFT" | "HARD";

export type CompoundStats = {
  deg_per_lap: number;
  base_pace: number;
  sample_stints?: number;
};

export type LapRow = {
  name_acronym: string;
  lap_number: number;
  lap_duration: number;
  compound: string;
  stint_number: number;
  tyre_age: number;
};

export type LessonData = {
  race: string;
  total_laps: number;
  pit_loss_seconds: number;
  fuel_effect_per_lap: number;
  compounds: Record<string, CompoundStats>;
  laps: LapRow[];
};

export type PitEvent = {
  lap: number;
  from: Compound;
  to: Compound;
  pitLoss: number;
};

export type SimLapPoint = {
  lap: number;
  time: number;
  compound: Compound;
  age: number;
};

export function formatRaceTime(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = (totalSeconds % 60).toFixed(1).padStart(4, "0");
  return `${hours}:${String(mins).padStart(2, "0")}:${secs}`;
}

export function calcLapTime(
  data: LessonData,
  lap: number,
  compound: Compound,
  age: number
): number {
  const c = data.compounds[compound];
  const fuel = data.fuel_effect_per_lap * (data.total_laps - lap);
  return Number((c.base_pace + c.deg_per_lap * age + fuel).toFixed(2));
}

export function runOneStop(data: LessonData, pitLap: number) {
  let total = data.pit_loss_seconds;
  const series: SimLapPoint[] = [];

  for (let lap = 1; lap <= data.total_laps; lap++) {
    const isStint1 = lap <= pitLap;
    const compound: Compound = isStint1 ? "SOFT" : "HARD";
    const age = isStint1 ? lap - 1 : lap - pitLap - 1;
    const time = calcLapTime(data, lap, compound, age);
    total += time;
    series.push({ lap, time, compound, age });
  }

  return { total, series };
}

export function findOptimalOneStop(data: LessonData) {
  let bestLap = 8;
  let best = runOneStop(data, 8);

  for (let p = 9; p <= data.total_laps - 7; p++) {
    const candidate = runOneStop(data, p);
    if (candidate.total < best.total) {
      best = candidate;
      bestLap = p;
    }
  }

  return {
    bestLap,
    bestTotal: best.total,
    bestSeries: best.series,
  };
}