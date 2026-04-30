# Offline data workspace

Use this folder for **raw source files** you obtain manually (no automatic downloads).

Suggested layout:

- `sources/medlineplus/` — MedlinePlus XML exports you place locally.
- `sources/medquad/` — MedQuAD or similar QA files.
- `sources/clinical/` — any institution-approved extracts (never commit restricted data).
- `datasets/` — your own curated CSV/JSON datasets for future training/validation (optional).

The **curated demo knowledge base** ships under `backend/app/data/` as JSON:

- `respiratory_conditions.json`
- `respiratory_red_flags.json`
- `respiratory_triage_rules.json`

The running application loads those JSON files directly; importers are stubs under `backend/scripts/` that you can extend to preprocess files from `sources/` into new JSON assets.

## Dataset-ready convention (optional)

If you want to bring your own dataset later, keep it **local-only** and drop it under:

- `backend/data/datasets/<dataset_name>/raw/` (original files)
- `backend/data/datasets/<dataset_name>/processed/` (derived artifacts you generate locally)

Nothing in this repo requires a dataset to run: the app works immediately with the curated respiratory KB in `backend/app/data/`.

Validation only (checks JSON parses):

```bash
cd backend
python scripts/build_domain_knowledge_base.py
```
