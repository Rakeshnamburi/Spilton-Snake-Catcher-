# Bundled LGD location data

These CSV files are a small, openly-licensed extract of the **India Local
Government Directory (LGD)** so the app's State → District → Mandal → Village
selectors and the location search work out of the box.

| File | Contents |
| --- | --- |
| `states.csv` | All 36 States / Union Territories |
| `districts.csv` | All 763 districts |
| `subdistricts.csv` | All 6,923 sub-districts (mandal / taluk / tehsil / circle) |
| `urban-local-bodies.csv` | 4,818 towns and urban local bodies, with their district |
| `wards.csv` | 6,200 urban wards (Karnataka), each tied to its town |
| `villages-all-india.csv.gz` | **662,235 villages and towns across all 36 states** (gzipped CSV) |

Coverage is national: every state, district and mandal in the country, the full
village directory, and every town. Urban wards are bundled for Karnataka, which
is the only state the open LGD mirror publishes wards for. Villages are matched to their mandal by LGD code, so the
State → District → Mandal → Village cascade and the name search work anywhere
in India.

**Source:** <https://github.com/planemad/india-local-government-directory>, a
mirror of the official <https://lgdirectory.gov.in> export.
**Licence:** Government Open Data License – India.

## Loading

```bash
cd services/api
python -m app.db.load_lgd
```

A full load takes about 30 seconds locally (662k villages, inserted with a
batched Core insert).

The loader uses the same import pipeline as
`python -m app.db.import_lgd <entity> <file>`, so it validates the hierarchy and
records an import audit job. It is safe to re-run — rows are upserted by LGD code.

## Getting the full national village set (optional)

This bundle ships villages for the five southern states only, to keep the
download small. For all ~640,000 Indian villages, download the current export
from <https://lgdirectory.gov.in/downloadDirectory.do> and import it:

```bash
python -m app.db.import_lgd villages path/to/villages.xlsx --source-version 2026-01-01
```

`source_version` should be the real export date, not the example above.
