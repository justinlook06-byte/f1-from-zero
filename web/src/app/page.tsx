"use client";

import { useEffect, useMemo, useState } from "react";
import { LessonData, findOptimalOneStop } from "../lib/strategy";
import StrategySandbox from "../components/StrategySandbox";
import LiveRaceEngineer from "../components/LiveRaceEngineer";

type Mode = "eli5" | "fan" | "nerd";
type Tab = "sandbox" | "live";

const EXPLAINERS: Record<Mode, { title: string; body: string }> = {
  eli5: {
    title: "Think of tyres like pencil erasers",
    body: "Fresh tyres are super grippy and fast, but every lap wears them down. Stopping for fresh tyres costs ~23 seconds in the pit lane—so drivers only pit when slow, worn tyres would cost them even more time.",
  },
  fan: {
    title: "Trading pit-lane time for fresh-tyre pace",
    body: "At Bahrain, a pit stop costs about 23 seconds. Soft tyres grip well early but wear out; Hard tyres last longer. Compare the Strategy Sandbox with Live Race Engineer mode.",
  },
  nerd: {
    title: "Linear fuel-corrected degradation model",
    body: "Per-stint median slopes from OpenF1 2024 Bahrain laps (fuel burn adjusted at 0.06 s/lap, validated at 0.36s MAE on VER). Total race time = Σ(base + deg × tyre_age + fuel_penalty) + 23.0s per pit stop.",
  },
};

export default function Home() {
  const [data, setData] = useState<LessonData | null>(null);
  const [tab, setTab] = useState<Tab>("sandbox");
  const [mode, setMode] = useState<Mode>("eli5");

  useEffect(() => {
    fetch("/data/lesson1_bahrain.json")
      .then((r) => r.json())
      .then((d: LessonData) => setData(d));
  }, []);

  const optimal = useMemo(() => {
    if (!data || !data.compounds["SOFT"] || !data.compounds["HARD"]) return null;
    return findOptimalOneStop(data);
  }, [data]);

  if (!data || !optimal) {
    return (
      <main className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center">
        <p className="text-zinc-400">Loading 2024 Bahrain race data...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 p-6 md:p-10">
      <div className="max-w-5xl mx-auto space-y-6">
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-zinc-800 pb-5">
          <div>
            <p className="text-xs uppercase tracking-widest text-red-500 font-semibold">
              F1 From Zero · Lesson 1
            </p>
            <h1 className="text-3xl font-bold mt-1">Why Do Drivers Pit?</h1>
            <p className="text-zinc-400 mt-1">
              Real telemetry from the {data.race} ({data.total_laps} laps · Pit
              loss: +{data.pit_loss_seconds}s)
            </p>
          </div>

          <div className="flex gap-2">
            {(["eli5", "fan", "nerd"] as Mode[]).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                  mode === m
                    ? "bg-red-600 text-white"
                    : "bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800"
                }`}
              >
                {m === "eli5" ? "ELI5" : m === "fan" ? "Casual Fan" : "Engineer"}
              </button>
            ))}
          </div>
        </header>

        <section className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-5">
          <h2 className="text-lg font-semibold">{EXPLAINERS[mode].title}</h2>
          <p className="text-zinc-300 mt-1 text-sm leading-relaxed">
            {EXPLAINERS[mode].body}
          </p>
          <p className="text-xs text-zinc-500 mt-2">
            Note: F1 also uses Medium tyres—at Bahrain 2024 teams overwhelmingly
            ran Soft and Hard compounds, so this lesson focuses on those two.
            Other circuits will include Mediums.
          </p>
        </section>

        <div className="flex gap-2">
          <button
            onClick={() => setTab("sandbox")}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
              tab === "sandbox"
                ? "bg-zinc-100 text-zinc-950"
                : "bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-white"
            }`}
          >
            Strategy Sandbox (Slider)
          </button>
          <button
            onClick={() => setTab("live")}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
              tab === "live"
                ? "bg-red-600 text-white"
                : "bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-white"
            }`}
          >
            Live Race Engineer (Play the Race)
          </button>
        </div>

        {tab === "sandbox" ? (
          <StrategySandbox
            data={data}
            bestLap={optimal.bestLap}
            bestTotal={optimal.bestTotal}
          />
        ) : (
          <LiveRaceEngineer
            data={data}
            bestLap={optimal.bestLap}
            bestSeries={optimal.bestSeries}
          />
        )}
      </div>
    </main>
  );
}