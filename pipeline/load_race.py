import requests, pandas as pd

BASE = "https://api.openf1.org/v1"

resp = requests.get(f"{BASE}/sessions", params={"year": 2024, "session_name": "Race"})
print("Status:", resp.status_code)
print("Body:", resp.text[:300])
resp.raise_for_status()

sessions = resp.json()
print(pd.DataFrame(sessions)[["session_key", "country_name", "circuit_short_name"]].head())

key = sessions[0]["session_key"]
laps = pd.DataFrame(requests.get(f"{BASE}/laps", params={"session_key": key}).json())
stints = pd.DataFrame(requests.get(f"{BASE}/stints", params={"session_key": key}).json())
print(laps.head())
print(stints.head())