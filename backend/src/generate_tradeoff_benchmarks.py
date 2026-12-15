"""Generate checkpoint summaries for the opt-in trade-off trial UI."""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.extend([str(ROOT / "backend"), str(ROOT / "backend" / "src")])

from config import DEFAULT_PARAMS, rcp_climate_params  # noqa: E402
from simulation import calculate_budget_components, simulate_year  # noqa: E402


INITIAL_VALUES = {
    "temp": 15.5, "precip": 1700.0, "municipal_demand": 100.0,
    "available_water": 2000.0, "crop_yield": 4500.0, "hot_days": 30.0,
    "extreme_precip_freq": 0.1, "ecosystem_level": 1000.0,
    "levee_level": 0.0, "high_temp_tolerance_level": 0.0,
    "forest_area": 5000.0, "planting_history": {}, "urban_level": 0.0,
    "resident_capacity": 0.0, "transportation_level": 100.0,
    "levee_investment_total": 0.0, "RnD_investment_total": 0.0,
    "risky_house_total": 10000.0, "non_risky_house_total": 0.0,
    "resident_burden": 0.0, "biodiversity_level": 0.0,
    "paddy_dam_area": 0.0, "cumulative_migrated_houses": 0.0,
    "cumulative_house_migration_mana": 0.0, "cumulative_planting_mana": 0.0,
    "cumulative_agricultural_RnD_mana": 0.0, "cumulative_defense_mana": 0.0,
    "initial_risky_house_total": 10000.0, "initial_crop_yield": 4500.0,
    "events_state": {}, "available_budget_mana": 10.0,
    "population_budget_multiplier": 1.0, "population_decline_penalty_mana": 0.0,
    "migration_infra_penalty_mana": 0.0, "flood_recovery_penalty_mana": 0.0,
    "last_25y_avg_flood_damage_jpy": 0.0,
}

ZERO = {
    "planting_trees_amount": 0, "house_migration_amount": 0,
    "dam_levee_construction_cost": 0, "paddy_dam_construction_cost": 0,
    "capacity_building_cost": 0, "agricultural_RnD_cost": 0,
}

POLICY_KEYS = list(ZERO)
POLICY_GROUPS = {
    "planting_trees_amount": ("森林中心", "Forest-led", "#4a8c5c"),
    "house_migration_amount": ("移転中心", "Relocation-led", "#a75d6a"),
    "dam_levee_construction_cost": ("堤防中心", "Levee-led", "#3d6b8f"),
    "paddy_dam_construction_cost": ("田んぼダム中心", "Paddy-storage-led", "#4f9296"),
    "capacity_building_cost": ("防災訓練中心", "Preparedness-led", "#8c7a3d"),
    "agricultural_RnD_cost": ("農業R&D中心", "Agriculture-R&D-led", "#c08a36"),
}


def valid_allocations(total, migration_cap=20, paddy_cap=6):
    """All integer portfolios that satisfy the same per-policy rules as the UI."""
    for trees in range(total + 1):
        for migration in range(min(total, migration_cap) + 1):
            for levee in [0, *range(5, total + 1)]:
                for paddy in range(min(6, paddy_cap, total) + 1):
                    for preparedness in range(2):
                        for research in range(3):
                            values = (trees, migration, levee, paddy, preparedness, research)
                            if sum(values) == total:
                                yield dict(zip(POLICY_KEYS, values))


def base_strategies():
    strategies = [("baseline", "無対策", "No action", "#9b9185", ZERO)]
    counters = {key: 0 for key in POLICY_KEYS}
    for index, allocation in enumerate(valid_allocations(10), start=1):
        dominant = max(POLICY_KEYS, key=lambda key: (allocation[key], -POLICY_KEYS.index(key)))
        counters[dominant] += 1
        label_ja, label_en, color = POLICY_GROUPS[dominant]
        strategies.append((
            f"portfolio_{index:03d}",
            f"{label_ja} {counters[dominant]:03d}",
            f"{label_en} {counters[dominant]:03d}",
            color,
            allocation,
        ))
    return strategies


def fit_to_budget(template, budget, state, paddy_mana_used=0):
    """Keep a portfolio's mix while respecting later-turn budget and cumulative caps."""
    if budget <= 0 or not any(template.values()):
        return dict(ZERO)
    migration_cap = max(0, 20 - int(round(state.get("cumulative_house_migration_mana", 0))))
    paddy_cap = max(0, 6 - int(paddy_mana_used))
    candidates = list(valid_allocations(budget, migration_cap=migration_cap, paddy_cap=paddy_cap))
    target_total = sum(template.values()) or 1
    return min(candidates, key=lambda candidate: (
        sum((candidate[key] / budget - template[key] / target_total) ** 2 for key in POLICY_KEYS),
        tuple(-candidate[key] for key in POLICY_KEYS),
    ))


def summarize(rows):
    count = len(rows) or 1
    return {
        "floodDamageJpy": round(sum(float(row["Flood Damage JPY"]) for row in rows)),
        "cropYield": round(sum(float(row["Crop Yield"]) for row in rows) / count, 2),
        "ecosystemLevel": round(sum(float(row["Ecosystem Level"]) for row in rows) / count, 2),
        "budgetCapacity": round(sum(float(row["available_budget_mana"]) for row in rows) / count, 2),
    }


def generate():
    climate_scenarios = (1.9, 4.5, 8.5)
    result = {"modelProfile": "standard", "climateScenarios": climate_scenarios, "strategies": []}
    for key, label_ja, label_en, color, template in base_strategies():
        scenarios = {}
        for rcp in climate_scenarios:
            params = {**DEFAULT_PARAMS, **rcp_climate_params[rcp]}
            state = {**INITIAL_VALUES, "planting_history": {}, "events_state": {}}
            periods = {}
            allocations = {}
            paddy_mana_used = 0
            previous_rows = []
            for start in (2026, 2051, 2076):
                if previous_rows:
                    state["last_25y_avg_flood_damage_jpy"] = sum(float(row["Flood Damage JPY"]) for row in previous_rows) / len(previous_rows)
                available = calculate_budget_components(start, state, params)["available_budget_mana"]
                budget = max(0, int(available + 0.5))
                allocation = fit_to_budget(template, budget, state, paddy_mana_used)
                paddy_mana_used += allocation["paddy_dam_construction_cost"]
                rows = []
                for year in range(start, start + 25):
                    state, output = simulate_year(year, state, allocation, params, fixed_seed=True)
                    rows.append(output)
                checkpoint = str(start + 24)
                periods[checkpoint] = summarize(rows)
                allocations[checkpoint] = allocation
                previous_rows = rows
            scenarios[str(rcp)] = {"allocations": allocations, "periods": periods}
        result["strategies"].append({
            "key": key, "labelJa": label_ja, "labelEn": label_en,
            "color": color, "scenarios": scenarios,
        })
    result["strategyCount"] = len(result["strategies"])
    return result


if __name__ == "__main__":
    target = ROOT / "frontend" / "src" / "data" / "tradeoff_benchmarks.json"
    target.write_text(json.dumps(generate(), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(target)
