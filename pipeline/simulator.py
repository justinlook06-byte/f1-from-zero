import json
import numpy as np
import pandas as pd


PARQUET_PATH = "data/2024_bahrain_laps.parquet"
OUT_JSON = "data/lesson1_bahrain.json"
FUEL_EFFECT_PER_LAP = 0.06  # cars get ~0.06s/lap faster as fuel burns off
PIT_LOSS_SECONDS = 23.0     # typical Bahrain pit-lane time loss


def fit_tyre_degradation(df: pd.DataFrame) -> dict:
    stint_slopes = []
    for (drv, stint, compound), g in df.groupby(["driver_number", "stint_number", "compound"]):
        if len(g) < 6 or g["tyre_age"].nunique() < 5:
            continue
        slope, intercept = np.polyfit(g["tyre_age"], g["fuel_corrected"], 1)
        stint_slopes.append({
            "driver_number": drv,
            "compound": compound,
            "slope": float(slope),
            "base": float(intercept),
            "laps": len(g),
        })

    slopes_df = pd.DataFrame(stint_slopes)
    deg_by_compound = {}
    for compound, g in slopes_df.groupby("compound"):
        # Use VER's stints if available for consistent base pace, else median
        ver_g = g[g["driver_number"] == 1]
        base_pace = float(ver_g["base"].median()) if len(ver_g) else float(g["base"].median())
        deg_by_compound[compound] = {
            "deg_per_lap": round(max(float(g["slope"].median()), 0.01), 4),
            "base_pace": round(base_pace, 3),
            "sample_stints": int(len(g)),
        }
    return deg_by_compound


def simulate_one_stop(pit_lap, total_laps, c1, c2, pit_loss=PIT_LOSS_SECONDS):
    total_time = 0.0
    for lap in range(1, total_laps + 1):
        fuel_penalty = FUEL_EFFECT_PER_LAP * (total_laps - lap)
        if lap <= pit_lap:
            age = lap - 1
            total_time += c1["base_pace"] + c1["deg_per_lap"] * age + fuel_penalty
        else:
            age = lap - pit_lap - 1
            total_time += c2["base_pace"] + c2["deg_per_lap"] * age + fuel_penalty
    return total_time + pit_loss


def validate_mae(df: pd.DataFrame, compounds: dict, total_laps: int, driver: str = "VER"):
    sub = df[
        (df["name_acronym"] == driver) & (df["compound"].isin(compounds.keys()))
    ].copy()

    preds = []
    for _, row in sub.iterrows():
        c = compounds[row["compound"]]
        fuel = FUEL_EFFECT_PER_LAP * (total_laps - row["lap_number"])
        pred = c["base_pace"] + c["deg_per_lap"] * row["tyre_age"] + fuel
        preds.append(pred)

    sub["predicted"] = preds
    sub["error"] = sub["predicted"] - sub["lap_duration"]

    mae = sub["error"].abs().mean()
    rmse = (sub["error"] ** 2).mean() ** 0.5
    bias = sub["error"].mean()

    print(f"\n=== Model Validation ({driver}, n={len(sub)} clean laps) ===")
    print(f"MAE  : {mae:.3f} s/lap")
    print(f"RMSE : {rmse:.3f} s/lap")
    print(f"Bias : {bias:+.3f} s/lap (+ means model predicts slower than actual)")


if __name__ == "__main__":
    df = pd.read_parquet(PARQUET_PATH)
    total_laps = int(df["lap_number"].max())

    # Drop slow outlier laps (traffic, yellow flags) using median + 5s threshold
    median_lap = df["lap_duration"].median()
    df = df[df["lap_duration"] <= median_lap + 5.0].copy()

    # Fuel-corrected lap time so tyre wear is isolated
    df["fuel_corrected"] = df["lap_duration"] - FUEL_EFFECT_PER_LAP * (total_laps - df["lap_number"])

    deg_by_compound = fit_tyre_degradation(df)

    print("=== Estimated Tyre Degradation (per-stint median, fuel-corrected) ===")
    for comp, stats in deg_by_compound.items():
        print(f"{comp:6s}: +{stats['deg_per_lap']:.3f} s/lap  (base {stats['base_pace']:.2f}s, stints={stats['sample_stints']})")

    validate_mae(df, deg_by_compound, total_laps, driver="VER")

    if "SOFT" in deg_by_compound and "HARD" in deg_by_compound:
        results = []
        for pit_lap in range(8, total_laps - 7):
            t = simulate_one_stop(pit_lap, total_laps, deg_by_compound["SOFT"], deg_by_compound["HARD"])
            results.append({"pit_lap": pit_lap, "total_seconds": round(t, 2)})

        best = min(results, key=lambda x: x["total_seconds"])
        worst = max(results, key=lambda x: x["total_seconds"])
        print("\n=== 1-Stop Simulator (SOFT -> HARD) ===")
        print(f"Optimal pit lap: Lap {best['pit_lap']} ({best['total_seconds']:.1f}s)")
        print(f"Worst pit lap:   Lap {worst['pit_lap']} (+{worst['total_seconds'] - best['total_seconds']:.1f}s slower)")

    featured = ["VER", "PER", "SAI", "LEC"]
    driver_laps = (
        df[df["name_acronym"].isin(featured)]
        .sort_values(["name_acronym", "lap_number"])
        .where(pd.notna, None)
        .to_dict(orient="records")
    )

    payload = {
        "race": "2024 Bahrain Grand Prix",
        "total_laps": total_laps,
        "pit_loss_seconds": PIT_LOSS_SECONDS,
        "fuel_effect_per_lap": FUEL_EFFECT_PER_LAP,
        "compounds": deg_by_compound,
        "laps": driver_laps,
    }

    with open(OUT_JSON, "w") as f:
        json.dump(payload, f)
    print(f"\nExported frontend dataset to {OUT_JSON}")