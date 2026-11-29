import os
import requests
import pandas as pd

BASE = "https://api.openf1.org/v1"
SESSION_KEY = 9472  # 2024 Bahrain GP (Race)

def fetch(endpoint, params):
    resp = requests.get(f"{BASE}/{endpoint}", params=params, timeout=30)
    resp.raise_for_status()
    return pd.DataFrame(resp.json())

laps = fetch("laps", {"session_key": SESSION_KEY})
stints = fetch("stints", {"session_key": SESSION_KEY})
pits = fetch("pit", {"session_key": SESSION_KEY})
drivers = fetch("drivers", {"session_key": SESSION_KEY})[
    ["driver_number", "name_acronym", "team_name", "team_colour"]
].drop_duplicates("driver_number")

# Attach stint info (compound, stint_number, tyre_age) to each lap
merged = laps.merge(stints, on="driver_number", how="left", suffixes=("", "_stint"))
merged = merged[
    (merged["lap_number"] >= merged["lap_start"])
    & (merged["lap_number"] <= merged["lap_end"])
].copy()
merged["tyre_age"] = merged["tyre_age_at_start"] + (merged["lap_number"] - merged["lap_start"])

# Mark pit-in laps using the pit endpoint
pit_laps = set(zip(pits["driver_number"], pits["lap_number"]))
merged["is_pit_in_lap"] = [
    (d, l) in pit_laps for d, l in zip(merged["driver_number"], merged["lap_number"])
]

# Attach driver acronyms and team names
merged = merged.merge(drivers, on="driver_number", how="left")

# Keep clean green-pace laps (no pit in/out, valid duration)
clean = merged[
    merged["lap_duration"].notna()
    & ~merged["is_pit_in_lap"]
    & ~merged["is_pit_out_lap"].fillna(False)
].copy()

cols = [
    "driver_number", "name_acronym", "team_name", "team_colour",
    "lap_number", "lap_duration", "stint_number", "compound", "tyre_age"
]
clean = clean[cols].sort_values(["driver_number", "lap_number"])

os.makedirs("data", exist_ok=True)
out_path = "data/2024_bahrain_laps.parquet"
clean.to_parquet(out_path, index=False)

print(f"Saved {len(clean)} clean laps to {out_path}")
print(clean[clean["name_acronym"] == "VER"].head(15).to_string(index=False))