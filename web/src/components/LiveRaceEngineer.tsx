"use client";

import { useEffect, useMemo, useState } from "react";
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
  Compound,
  LessonData,
  PitEvent,
  SimLapPoint,
  calcLapTime,
  formatRaceTime,
} from "../lib/strategy";

type LiveLapPoint = {
  lap: number;
  userTime: number;
  compound: Compound;
  tyreAge: number;
  pitEvent?: PitEvent;
};

type Props = {
  data: LessonData;
  bestLap: number;
  bestSeries: SimLapPoint[];
};

export default function LiveRaceEngineer({ data, bestLap, bestSeries }: Props) {
  const [liveLap, setLiveLap] = useState<number>(1);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentCompound, setCurrentCompound] = useState<Compound>("SOFT");
  const [tyreAge, setTyreAge] = useState<number>(0);
  const [livePits, setLivePits] = useState<PitEvent[]>([]);
  const [liveHistory, setLiveHistory] = useState<LiveLapPoint[]>([]);
  const [decisionOpen, setDecisionOpen] = useState<boolean>(false);
  const [promptedLap17, setPromptedLap17] = useState<boolean>(false);

  const stepLiveLap = (pitTo?: Compound) => {
    if (liveLap > data.total_laps) return;

    let nextCompound = currentCompound;
    let nextAge = tyreAge;
    let pitEvent: PitEvent | undefined;

    if (pitTo) {
      pitEvent = {
        lap: liveLap,
        from: currentCompound,
        to: pitTo,
        pitLoss: data.pit_loss_seconds,
      };
      nextCompound = pitTo;
      nextAge = 0;
      setLivePits((prev) => [...prev, pitEvent!]);
    }

    const lapTime = calcLapTime(data, liveLap, nextCompound, nextAge);
    setLiveHistory((prev) => [
      ...prev,
      {
        lap: liveLap,
        userTime: lapTime,
        compound: nextCompound,
        tyreAge: nextAge,
        pitEvent,
      },
    ]);
    setCurrentCompound(nextCompound);
    setTyreAge(nextAge + 1);

    const upcomingLap = liveLap + 1;
    setLiveLap(upcomingLap);
    setDecisionOpen(false);

    if (upcomingLap === 17 && !promptedLap17 && livePits.length === 0 && !pitTo) {
      setIsPlaying(false);
      setDecisionOpen(true);
      setPromptedLap17(true);
    } else if (upcomingLap > data.total_laps) {
      setIsPlaying(false);
    }
  };

  useEffect(() => {
    if (!isPlaying || decisionOpen || liveLap > data.total_laps) return;
    const id = setInterval(() => stepLiveLap(), 180);
    return () => clearInterval(id);
  });

  const resetRace = () => {
    setIsPlaying(false);
    setLiveLap(1);
    setCurrentCompound("SOFT");
    setTyreAge(0);
    setLivePits([]);
    setLiveHistory([]);
    setDecisionOpen(false);
    setPromptedLap17(false);
  };

  const stats = useMemo(() => {
    const completedLaps = liveHistory.length;
    const userLapSum = liveHistory.reduce((acc, p) => acc + p.userTime, 0);
    const userPitSum = livePits.reduce((acc, p) => acc + p.pitLoss, 0);
    const userTotal = userLapSum + userPitSum;

    const optSlice = bestSeries.slice(0, completedLaps);
    const optLapSum = optSlice.reduce((acc, p) => acc + p.time, 0);
    const optPitSum = completedLaps >= bestLap ? data.pit_loss_seconds : 0;
    const optTotal = optLapSum + optPitSum;

    const chartData = bestSeries.map((optPt) => {
      const userPt = liveHistory.find((h) => h.lap === optPt.lap);
      return {
        lap: optPt.lap,
        user: userPt ? userPt.userTime : null,
        optimal: optPt.time,
      };
    });

    return {
      completedLaps,
      userTotal,
      optTotal,
      gap: userTotal - optTotal,
      finished: completedLaps >= data.total_laps,
      chartData,
    };
  }, [data, bestLap, bestSeries, liveHistory, livePits]);

  return (
    <section className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-6 space-y-5">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-3">
          <p className="text-xs text-zinc-400">Race Progress</p>
          <p className="text-xl font-bold mt-1">
            Lap {Math.min(liveLap, data.total_laps)} / {data.total_laps}
          </p>
        </div>
        <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-3">
          <p className="text-xs text-zinc-400">Current Tyre</p>
          <p
            className={`text-xl font-bold mt-1 ${
              currentCompound === "SOFT" ? "text-red-400" : "text-zinc-100"
            }`}
          >
            {currentCompound}{" "}
            <span className="text-xs font-normal text-zinc-400">
              ({tyreAge} laps old)
            </span>
          </p>
        </div>
        <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-3">
          <p className="text-xs text-zinc-400">Your Pit Stops</p>
          <p className="text-xl font-bold mt-1">{livePits.length}</p>
        </div>
        <div className="bg-zinc-950 border border-zinc-800 rounded-lg p-3">
          <p className="text-xs text-zinc-400">Gap vs. Optimal</p>
          <p
            className={`text-xl font-bold mt-1 ${
              stats.gap <= 1 ? "text-emerald-400" : "text-amber-400"
            }`}
          >
            {stats.completedLaps === 0
              ? "0.0s"
              : `${stats.gap >= 0 ? "+" : ""}${stats.gap.toFixed(1)}s`}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => setIsPlaying((p) => !p)}
          disabled={stats.finished || decisionOpen}
          className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-40 text-sm font-semibold"
        >
          {isPlaying
            ? "Pause Race"
            : stats.completedLaps === 0
            ? "Start Race"
            : "Resume Race"}
        </button>
        <button
          onClick={() => stepLiveLap()}
          disabled={stats.finished || isPlaying || decisionOpen}
          className="px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-sm font-medium"
        >
          +1 Lap
        </button>
        <button
          onClick={() => {
            setIsPlaying(false);
            setDecisionOpen(true);
          }}
          disabled={stats.finished}
          className="px-4 py-2 rounded-lg bg-amber-500 text-zinc-950 hover:bg-amber-400 disabled:opacity-40 text-sm font-bold"
        >
          Box Now! (Pit Decision)
        </button>
        <button
          onClick={resetRace}
          className="px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-700 hover:border-zinc-500 text-sm text-zinc-300 ml-auto"
        >
          Reset Race
        </button>
      </div>

      {decisionOpen && !stats.finished && (
        <div className="bg-red-950/40 border border-red-500/60 rounded-xl p-4 space-y-3">
          <p className="text-sm font-bold text-red-400">
            RADIO CALL · LAP {liveLap}: Your {currentCompound} tyres are{" "}
            {tyreAge} laps old. What&apos;s the call?
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => {
                setDecisionOpen(false);
                setIsPlaying(true);
              }}
              className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-sm font-semibold"
            >
              Stay Out on {currentCompound}
            </button>
            <button
              onClick={() => {
                stepLiveLap("HARD");
                setIsPlaying(true);
              }}
              className="px-4 py-2 rounded-lg bg-zinc-100 text-zinc-950 hover:bg-white text-sm font-bold"
            >
              Pit → HARD (+{data.pit_loss_seconds}s)
            </button>
            <button
              onClick={() => {
                stepLiveLap("SOFT");
                setIsPlaying(true);
              }}
              className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-sm font-bold"
            >
              Pit → SOFT (+{data.pit_loss_seconds}s)
            </button>
          </div>
        </div>
      )}

      {stats.finished && (
        <div className="bg-emerald-950/40 border border-emerald-500/50 rounded-xl p-4">
          <p className="font-bold text-emerald-400">
            Checkered Flag! Your race time: {formatRaceTime(stats.userTotal)}
            {" · "}Optimal 1-Stop (Lap {bestLap}):{" "}
            {formatRaceTime(stats.optTotal)} ({stats.gap >= 0 ? "+" : ""}
            {stats.gap.toFixed(1)}s)
          </p>
        </div>
      )}

      {livePits.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {livePits.map((p, idx) => (
            <span
              key={idx}
              className="text-xs bg-zinc-950 border border-zinc-700 rounded-full px-3 py-1 text-zinc-300"
            >
              Pit {idx + 1}: Lap {p.lap} · {p.from} → {p.to} (+{p.pitLoss}s)
            </span>
          ))}
        </div>
      )}

      <div className="h-96 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={stats.chartData}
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
            />
            <Legend
              verticalAlign="top"
              height={48}
              wrapperStyle={{ paddingBottom: "16px" }}
            />
            {livePits.map((p, idx) => (
              <ReferenceLine
                key={idx}
                x={p.lap}
                stroke="#ef4444"
                strokeDasharray="4 4"
                label={{
                  value: `L${p.lap}: ${p.from}→${p.to} (+${p.pitLoss}s)`,
                  fill: "#ef4444",
                  position: "top",
                  fontSize: 11,
                }}
              />
            ))}
            <Line
              type="monotone"
              dataKey="optimal"
              name={`Optimal 1-Stop (Pit L${bestLap})`}
              stroke="#10b981"
              strokeDasharray="5 5"
              strokeWidth={2}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="user"
              name="Your Live Run"
              stroke="#ef4444"
              strokeWidth={2.5}
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}