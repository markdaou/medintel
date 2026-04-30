"""
Placeholder importer for MedlinePlus XML dumps.

Place downloaded XML under ``backend/data/sources/medlineplus/`` (create the folder).
This script does not download data. To use: parse XML and emit JSONL snippets aligned
with the respiratory niche, then merge into ``app/data`` using ``build_domain_knowledge_base.py``.
"""

def main() -> None:
    print("MedlinePlus importer stub: add parsing logic for local XML files in backend/data/sources/medlineplus/")


if __name__ == "__main__":
    main()
