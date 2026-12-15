import sys
import unittest
from pathlib import Path

BACKEND = Path(__file__).resolve().parent
sys.path.extend([str(BACKEND), str(BACKEND / "src")])

from config import DEFAULT_PARAMS  # noqa: E402
from generate_tradeoff_benchmarks import base_strategies, fit_to_budget  # noqa: E402
from models import DecisionVar, IntermediateEvaluationRequest  # noqa: E402
from resident_council import PERSONA_KEYS, _build_fallback_short_voice, _short_voice_is_weak  # noqa: E402


class ChoiceComparisonTest(unittest.TestCase):
    def test_comparison_uses_unchanged_production_model(self):
        self.assertEqual(DEFAULT_PARAMS["paddy_dam_yield_coef"], 0.01)
        self.assertEqual(DEFAULT_PARAMS["levee_ecosystem_damage_coef"], 0.03)

    def test_reference_portfolios_cover_all_valid_first_turn_allocations(self):
        strategies = base_strategies()
        self.assertEqual(len(strategies), 450)
        allocations = [tuple(strategy[4].values()) for strategy in strategies]
        self.assertEqual(len(allocations), len(set(allocations)))

    def test_later_turn_allocation_respects_budget_and_caps(self):
        template = base_strategies()[-1][4]
        allocation = fit_to_budget(
            template,
            5,
            {"cumulative_house_migration_mana": 18},
            paddy_mana_used=5,
        )
        self.assertEqual(sum(allocation.values()), 5)
        self.assertLessEqual(allocation["house_migration_amount"], 2)
        self.assertLessEqual(allocation["paddy_dam_construction_cost"], 1)

    def test_resident_fallbacks_are_actionable_requests(self):
        decision = DecisionVar(
            year=2026,
            planting_trees_amount=1,
            house_migration_amount=1,
            dam_levee_construction_cost=0,
            paddy_dam_construction_cost=1,
            capacity_building_cost=1,
            transportation_invest=0,
            agricultural_RnD_cost=1,
            cp_climate_params=4.5,
        )
        rows = [{
            "Year": year,
            "Flood Damage": 10,
            "Flood Damage JPY": 1_000_000,
            "Crop Yield": 4_000,
            "Ecosystem Level": 70,
        } for year in range(2026, 2051)]
        request = IntermediateEvaluationRequest(
            stage_index=1,
            checkpoint_year=2051,
            period_start_year=2026,
            period_end_year=2050,
            decision_var=decision,
            simulation_rows=rows,
            language="ja",
        )
        for persona in PERSONA_KEYS:
            for _ in range(20):
                voice = _build_fallback_short_voice(persona, 5, request)
                self.assertFalse(_short_voice_is_weak(voice, request), voice)


if __name__ == "__main__":
    unittest.main()
