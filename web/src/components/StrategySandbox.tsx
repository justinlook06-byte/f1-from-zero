"use client";

import { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
  Legend,
  Label,
} from "recharts";
import {
  LessonData,
  formatRaceTime,
  runOneStop,
} from "../lib/strategy";

type Props = {
  data: LessonData;
  bestLap: number;
  bestTotal: number;
};

export default function StrategySandbox({ data, bestLap, bestTotal }: Props) {
  const [pitLap, setPitLap] = useState<number>(bestLap);
  const [driver, setDriver] = useState<string>("VER");

  const drivers = useMemo(
    () => Array.from(new Set(data.laps.map((l) => l.name_acronym))),
    [data.laps]
  );

  const sandbox = useMemo(() => runOneStop(data, pitLap), [data, pitLap]);
  const delta = sandbox.total - bestTotal;

  const chartData = useMemo(() => {
    const actualByLap = new Map<number, number>();
    for (const row of data.laps) {
      if (row.name_acronym === driver) {
        actualByLap.set(row.lap_number, Number(row.lap_duration.toFixed(2)));
      }
    }
    return sandbox.series.map((pt) => ({
      lap: pt.lap,
      simulated: pt.time,
      actual: actualByLap.get(pt.lap) ?? null,
    }));
  }, [data.laps, driver, sandbox.series]);

  const feedback =
    delta < 1.0
      ? `Spot on! Pitting on Lap ${pitLap} (SOFT → HARD, +${data.pit_loss_seconds}s pit loss) is right in the sweet spot.`
      : pitLap < bestLap
      ? `Too early—your Hard tyres have to survive ${data.total_laps - pitLap} laps and wear out near the finish (+${delta.toFixed(1)}s slower).`
      : `Too late—you stayed out on worn Softs for ${pitLap} laps and gave up too much time (+${delta.toFixed(1)}s slower).`;

  return (
    <section className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-6 space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex-1">
          <label className="block text-sm font-medium text-zinc-300 mb-2">
            Choose your pit-stop lap (SOFT → HARD):{" "}
            <span className="text-red-400 font-bold">Lap {pitLap}</span>
          </label>
          <input
            type="range"
            min={8}
            max={data.total_laps - 7}
            value={pitLap}
            onChange={(e) => setPitLap(Number(e.target.value))}
            className="w-full accent-red-500 cursor-pointer"
          />
          <div className="flex justify-between text-xs text-zinc-500 mt-1">
            <span>Lap 8 (Early)</span>
            <span>Optimal: Lap {bestLap}</span>
            <span>Lap {data.total_laps - 7} (Late)</span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 min-w-[330px]">
          <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-3">
            <p className="text-xs text-zinc-400">Pit Stop</p>
            <p className="text-sm font-bold text-red-400 mt-1">SOFT → HARD</p>
            <p className="text-xs text-zinc-500">+{data.pit_loss_seconds}s loss</p>
          </div>
          <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-3">
            <p className="text-xs text-zinc-400">Simulated Race</p>
            <p className="text-lg font-bold mt-1">
              {formatRaceTime(sandbox.total)}
            </p>
          </div>
          <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-3">
            <p className="text-xs text-zinc-400">vs. Optimal</p>
            <p
              className={`text-lg font-bold mt-1 ${
                delta < 1 ? "text-emerald-400" : "text-amber-400"
              }`}
            >
              +{delta.toFixed(1)}s
            </p>
          </div>
        </div>
      </div>

      <p className="text-sm bg-zinc-950 border border-zinc-800 rounded-lg px-4 py-3 text-zinc-200">
        {feedback}
      </p>

      <div className="flex items-center justify-between pt-2">
        <h3 className="text-sm font-semibold text-zinc-300">
          Simulated Strategy vs. Actual Race Laps
        </h3>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-zinc-400">Compare driver:</span>
          <select
            value={driver}
            onChange={(e) => setDriver(e.target.value)}
            className="bg-zinc-950 border border-zinc-700 rounded-md px-2 py-1 text-zinc-100"
          >
            {drivers.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="h-96 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={chartData}
            margin={{ top: 44, right: 20, left: 16, bottom: 24 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
            <XAxis dataKey="lap" stroke="#a1a1aa">
              <Label
                value={`Lap Number (1–${data.total_laps})`}
                offset={-14}
                position="insideBottom"
                fill="#a1a1aa"
                fontSize={12}
              />
            </XAxis>
            <YAxis domain={["auto", "auto"]} stroke="#a1a1aa" unit="s">
              <Label
                value="Lap Time (s — lower is faster)"
                angle={-90}
                position="insideLeft"
                style={{ textAnchor: "middle" }}
                fill="#a1a1aa"
                fontSize={12}
              />
            </YAxis>
            <Tooltip
              contentStyle={{
                backgroundColor: "#09090b",
                borderColor: "#27272a",
              }}
              labelFormatter={(lap) =>
                `Lap ${lap}${
                  Number(lap) === pitLap
                    ? ` · PIT: SOFT → HARD (+${data.pit_loss_seconds}s)`
                    : ""
                }`
              }
            />
            <Legend
              verticalAlign="top"
              height={48}
              wrapperStyle={{ paddingBottom: "16px" }}
            />
            <ReferenceLine
              x={pitLap}
              stroke="#ef4444"
              strokeDasharray="4 4"
              label={{
                value: `Pit L${pitLap}: SOFT→HARD (+${data.pit_loss_seconds}s)`,
                fill: "#ef4444",
                position: "top",
                fontSize: 12,
              }}
            />
            <Line
              type="monotone"
              dataKey="simulated"
              name="Your Simulated Strategy"
              stroke="#ef4444"
              strokeWidth={2.5}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="actual"
              name={`${driver} Actual Laps`}
              stroke="#38bdf8"
              strokeWidth={2}
              dot={false}
              connectNulls
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}