# F1 From Zero

An interactive platform that turns real Formula 1 telemetry into plain-language lessons and strategy simulations for new fans.

## Status
Work in progress — building Lesson 1 ("Why do drivers pit?").

## Architecture
- `pipeline/` — Python scripts to ingest and clean race data from OpenF1
- `data/` — Cached, cleaned Parquet/JSON datasets
- `web/` — Next.js interactive frontend (coming next)