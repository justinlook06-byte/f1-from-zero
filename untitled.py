import fastf1
fastf1.Cache.enable_cache('data/cache')
session = fastf1.get_session(2024, 'Bahrain', 'R')  # pick any race
session.load()
laps = session.laps[['Driver','LapNumber','LapTime','Compound','TyreLife','Stint','PitInTime']]
laps['LapSeconds'] = laps['LapTime'].dt.total_seconds()
print(laps[laps.Driver == 'VER'].head(20))