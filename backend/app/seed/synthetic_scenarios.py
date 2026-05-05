"""
Deterministic respiratory case scenarios: each serial in [0, n) maps to a distinct
(chief_complaint, narrative, keyword set) pairing so seeded cases cannot repeat the same vignette.

Serial space uses a bijective lattice over LEADS × MODIFIERS — large enough for 100+ seeds.
"""

from __future__ import annotations

import random
from typing import Any

# Chiefs: distinct adult respiratory/airway anchors (paired with modifiers below — every pair is unique).
_LEADS_RAW = """
Recurrent whistling airflow when exhaling sharply
Morning chest heaviness relieved slightly by steam inhalation
Throat tickle evolving into bronchial irritation over days
Rebound chest tightness after stopping inhaled steroid briefly
Painful inspirations after long videoconferencing with shallow breathing
Sudden coughing fit triggered by aerosol disinfectant exposure
Sticky sputum with streaks darker than prior URI seasons
Nasal blockage with frontal pressure radiating toward teeth roots
Otalgia fullness with mucopurulent post-nasal drip at night
Viral prodrome tingling airway then dense productive cough phase
Outdoor exertion intolerance on humid afternoons only
Cold-air triggered bronchospasm on bicycle commute downhill
Smoke exposure at bonfire triggering raspy phonation overnight
Occupational solvent odor linked to airway burning sensation
Holiday travel fatigue with escalating dry airway discomfort
Altitude cabin pressure change with intermittent ear fullness and cough
Rinsing sinus rinse paradoxically worsening cough reflex arcs
Aspiration worry after choke episode with intermittent stridor-ish sound
Chest wall soreness asymmetric after aggressive rowing session
Pain over shoulder blade syncing with deepest breath phases
Hypoxia sensation without objective measurement documented by patient
Morning headaches plus mouth breathing dryness on waking
Tongue dryness with sticky thick mucus pooling overnight
Bradypnea subjective sense with air hunger paradox at rest intermittently
Pursed-lip reflex adopted unconsciously easing perceived restriction
Accessory muscle use noted by partner during sleep hours
Rebound wheeze after missing two maintenance inhaler doses
Household cat dander exposure linked to sneeze-cough sequences
Moldy basement exposure weekend leading to mucosal inflammation story
Post-viral anosmia partial with odd taste distortion during meals
Reflux suspicion because symptoms spike after late heavy meals
Nocturnal dyspnea episodes twice weekly without orthopnea language
Daytime somnolence plus partner-reported snoring during allergy season
Hemoptysis teaspoon-streak mucus panic then improving after hydration
Chest vibration sensation during cough bursts like loose secretions rumble
Pain when laughing hard after presumed rib contusion slipping on ice
Sternum tenderness reproduced with palpation after cough paroxysms
Tight-band sensation encircling lower ribs intermittently afternoons
"""


_MODIFIERS_RAW = """
Patient notes peak discomfort late evenings weekdays
Symptoms eased modestly upright forward-lean seated posture
No documented fever thermometer but episodes of chills sensations
Spirometry not available but subjective peak flow variability described
Occupation mostly desk-bound with intermittent warehouse visits lately
Allergist follow-up overdue by several months deliberate deferral
Vaccinations up to date per verbal report influenza current season unclear
Smoke exposure ceased two years ago occasional social secondhand feared
Hydration admittedly low during busiest work stretches
Moderate acetaminophen taken intermittently GI tolerance ok
Ibuprofen avoided due to stomach sensitivity history voiced
Bronchodilator trial variable timing adherence imperfect last week
Nebulizer borrowed from relative used once skepticism voiced
Emergency hotline contacted once earlier week symptoms waxed then eased
Occupational silica dust negligible per self-report low confidence
Outdoor pollen counts reported high locally on symptom spike days
Indoor humidifier malfunction suspected dryness narrative emphasized
Carbon monoxide detectors present home batteries reported fresh verbally
Pulse oximeter home device reads normal when calm patient claims
Chest imaging never obtained prior similar symptom cluster years ago
Antibiotics course completed unrelated skin issue antibiotic exposure recent
Dental procedures none recent oral hygiene stable per patient
Psychological stress spike coincides symptom onset plausible contributor
Hydration saline packets used traveler abroad returned symptom timeline fits
Fitness tracker sleep debt elevated coinciding subjective breathlessness creep
Hydration binge yesterday paradoxically thickened mucus patient confused
"""


# Second narrative layer rotates by serial-derived indices → unique prose per case.
_SENT_A = """Denies calf asymmetry tenderness or asymmetric leg swelling verbally.
Occupation sedentary with occasional treadmill attempts limited by airway symptoms.""".split("\n")

_SENT_B = """Household denies recent hospitalized contacts for pneumonia verbally.
Nutrition irregular snacking heavier evenings patient admits.""".split("\n")

_SENT_C = """Spirometer home device absent; symptom diary not kept consistently patient admits."""
_SENT_C_EXTRA = """Travel limited regional driving only last month per chart-free recall."""
_SENT_POOL = [_SENT_C.strip(), _SENT_C_EXTRA.strip()]

_KEYWORD_SETS: tuple[tuple[str, ...], ...] = (
    ("Shortness of breath", "Wheeze", "Fatigue"),
    ("Fever", "Cough", "Chest discomfort"),
    ("Congestion", "Headache", "Fatigue"),
    ("Sore throat", "Cough", "Congestion"),
    ("Chest tightness", "Cough", "Shortness of breath"),
    ("Cough", "Fatigue", "Chest discomfort"),
    ("Wheeze", "Cough", "Chest tightness"),
    ("Nasal blockage", "Post-nasal drip", "Cough"),
    ("Chest discomfort", "Shortness of breath", "Dizziness"),
    ("Sore throat", "Fever", "Headache"),
    ("Chest discomfort", "Cough", "Fatigue"),
    ("Shortness of breath", "Congestion", "Fatigue"),
    ("Cough", "Wheeze", "Fatigue"),
    ("Chest tightness", "Fatigue", "Headache"),
    ("Shortness of breath", "Cough", "Chest discomfort"),
    ("Congestion", "Sore throat", "Fatigue"),
    ("Cough", "Chest discomfort", "Headache"),
    ("Wheeze", "Fatigue", "Chest discomfort"),
    ("Shortness of breath", "Cough", "Wheeze"),
    ("Nasal blockage", "Headache", "Fatigue"),
    ("Chest discomfort", "Wheeze", "Shortness of breath"),
    ("Cough", "Congestion", "Chest tightness"),
    ("Fever", "Cough", "Fatigue"),
    ("Shortness of breath", "Dizziness", "Chest discomfort"),
    ("Chest tightness", "Cough", "Congestion"),
)


class ScenarioLibrary:
    """Builds disjoint intake payloads for seeded clinical cases."""

    _leads: list[str]
    _mods: list[str]

    def __init__(self) -> None:
        self._leads = [s.strip() for s in _LEADS_RAW.splitlines() if s.strip()]
        self._mods = [s.strip() for s in _MODIFIERS_RAW.splitlines() if s.strip()]
        ncombo = len(self._leads) * len(self._mods)
        if ncombo < 120:
            raise RuntimeError(f"Scenario lattice too small: {ncombo}")

    def build_payload(self, serial: int, rng: random.Random) -> dict[str, Any]:
        """Return CaseSubmit-compatible dict distinct for each serial."""
        nl, nm = len(self._leads), len(self._mods)
        r = serial % nl
        q = serial // nl
        cidx = q % nm
        lead = self._leads[r]
        mod = self._mods[cidx]
        tweaks = rng.choice(
            [
                " No syncope reported.",
                " Denies hemoptysis beyond described streaking if any noted above.",
                " Uses rescue bronchodilator with partial relief when available.",
                " Temperature not measured reliably at home.",
                " Activity tolerance described in plain language without formal six-minute walk.",
            ]
        )
        chief = f"{lead}. {mod}.{tweaks}"

        na = _SENT_A[serial % len(_SENT_A)]
        nb = _SENT_B[(serial // 5) % len(_SENT_B)]
        nc = _SENT_POOL[(serial // 13) % len(_SENT_POOL)]
        symptom_free_text = (
            f"Structured airway narrative #{serial}: {na} {nb} {nc} "
            f"Chief thread distinct from cohort peers for retrieval diversity."
        )

        kws = list(_KEYWORD_SETS[serial % len(_KEYWORD_SETS)])
        progression_pool = ["stable", "worsening", "persistent", "intermittent", "waxing_then_waning", "slowly_improving"]
        prog = progression_pool[(r + cidx + serial) % len(progression_pool)]
        severity = max(2, min(10, ((r + 3 * cidx + serial) % 9) + 2))

        dur = max(1, min(52, ((r * 7 + cidx * 11 + serial * 13) % 48) + 1))
        life_opts = ([], ["Shift work fatigue"], ["Recent air travel"], ["Seasonal allergens"], ["Home renovation dust"])
        life = rng.choice(life_opts)
        cond_opts = ([], ["asthma"], ["hypertension"], ["COPD"], ["OSA on CPAP"], ["GERD overlap suspected"])
        existing = rng.choice(cond_opts)

        timeline_events = [
            {"label": "First noticed airway change", "day_offset": -dur},
            {"label": "Highest intensity window", "day_offset": rng.randint(-min(dur, 6), 0)},
            {"label": "Last rescue therapy attempt", "day_offset": rng.randint(-3, 0)},
        ]

        return {
            "chief_complaint": chief,
            "symptom_keywords": kws,
            "symptom_free_text": symptom_free_text,
            "severity": severity,
            "duration_days": dur,
            "progression": prog,
            "lifestyle_factors": list(life),
            "existing_conditions_mentioned": list(existing),
            "timeline_events": timeline_events,
            "has_attachments": False,
            "age_range": rng.choice(["18-29", "30-39", "40-49", "50-59", "60-69"]),
            "sex": rng.choice(["male", "female", "other"]),
        }
