from pydantic import BaseModel, ConfigDict, Field
from typing import List, Optional, Dict, Any

class DecisionVar(BaseModel):
    year: int
    planting_trees_amount: float
    house_migration_amount: float
    dam_levee_construction_cost: float
    paddy_dam_construction_cost: float
    capacity_building_cost: float
    transportation_invest: float
    agricultural_RnD_cost: float
    cp_climate_params: float

class CurrentValues(BaseModel):
    temp: float
    precip: float
    municipal_demand: float
    available_water: float
    crop_yield: float
    hot_days: float
    extreme_precip_freq: float
    ecosystem_level: float
    levee_level: Optional[float] = 0.0
    high_temp_tolerance_level: Optional[float] = 0.0
    forest_area: Optional[float] = 0.0
    planting_history: Optional[Dict[int, float]] = {}
    urban_level: Optional[float] = 0.0
    resident_capacity: Optional[float] = 0.0
    transportation_level: Optional[float] = 100.0
    levee_investment_total: Optional[float] = 0.0
    RnD_investment_total: Optional[float] = 0.0
    risky_house_total: Optional[float] = 10000.0
    non_risky_house_total: Optional[float] = 0.0
    resident_burden: Optional[float] = 0.0
    biodiversity_level: Optional[float] = 0.0
    paddy_dam_area: float = 0.0
    cumulative_migrated_houses: Optional[float] = 0.0
    cumulative_house_migration_mana: Optional[float] = 0.0
    initial_risky_house_total: Optional[float] = None
    initial_crop_yield: Optional[float] = None
    events_state: Optional[Dict[str, Any]] = {}
    available_budget_mana: Optional[float] = 10.0
    population_budget_multiplier: Optional[float] = 1.0
    population_decline_penalty_mana: Optional[float] = 0.0
    migration_infra_penalty_mana: Optional[float] = 0.0
    flood_recovery_penalty_mana: Optional[float] = 0.0
    last_25y_avg_flood_damage_jpy: Optional[float] = 0.0

class BlockRaw(BaseModel):
    period: str
    raw: Dict[str, float]
    score: Dict[str, float]
    total_score: float

class ModelOverrides(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    runoff_coef: float | None = Field(None, ge=0, le=1)
    necessary_water_for_crops: float | None = Field(None, ge=1, le=2000)
    agricultural_return_flow_ratio: float | None = Field(None, ge=0, le=1)
    forest_degradation_rate: float | None = Field(None, ge=0, le=0.05)
    forest_flood_reduction_coef: float | None = Field(None, ge=0, le=2)
    forest_water_retention_coef: float | None = Field(None, ge=0, le=5)
    max_potential_yield: float | None = Field(None, ge=1000, le=10000)
    paddy_dam_yield_coef: float | None = Field(None, ge=0, le=0.2)
    flood_crop_damage_coef: float | None = Field(None, ge=0, le=0.00005)
    flood_damage_coefficient: float | None = Field(None, ge=0, le=5000000)
    levee_ecosystem_damage_coef: float | None = Field(None, ge=0, le=0.2)


class SimulationRequest(BaseModel):
    user_name: str
    scenario_name: str
    mode: str
    decision_vars: List[DecisionVar] = []
    num_simulations: int = 100
    current_year_index_seq: CurrentValues
    model_overrides: ModelOverrides = Field(default_factory=ModelOverrides)

class SimulationResponse(BaseModel):
    scenario_name: str
    data: List[Dict[str, Any]]
    block_scores: List[BlockRaw]

class CompareRequest(BaseModel):
    scenario_names: List[str]
    variables: List[str]

class CompareResponse(BaseModel):
    message: str
    comparison: Dict[str, Any]


class ScenarioExplorationRequest(BaseModel):
    mode: str = "team"
    rcp_value: float = 4.5
    model_overrides: ModelOverrides = Field(default_factory=ModelOverrides)


class IntermediateEvaluationRequest(BaseModel):
    stage_index: int
    checkpoint_year: int
    period_start_year: int
    period_end_year: int
    language: str = "ja"
    decision_var: DecisionVar
    simulation_rows: List[Dict[str, Any]]


class IntermediateEvaluationResponse(BaseModel):
    stage_index: int
    checkpoint_year: int
    period_start_year: int
    period_end_year: int
    model: str
    feedback: str
    policy_summary: List[str]
    event_highlights: List[str]
    headline: str = ""
    subheadline: str = ""
    lead: str = ""
    expert_comment: str = ""
    policy_assessment: str = ""
    article_body: str = ""


class ResidentVoice(BaseModel):
    persona_key: str
    display_name: str
    handle: str
    avatar: str
    role: str
    focus: str
    score: int
    short_voice: str


class ResidentCouncilResponse(BaseModel):
    stage_index: int
    checkpoint_year: int
    period_start_year: int
    period_end_year: int
    model: str
    scores: Dict[str, int]
    residents: List[ResidentVoice]


class ResidentInterviewRequest(IntermediateEvaluationRequest):
    persona_key: str
    score: Optional[int] = None
    interview_index: Optional[int] = 1
    interview_focus: Optional[str] = None


class ResidentInterviewResponse(BaseModel):
    stage_index: int
    checkpoint_year: int
    period_start_year: int
    period_end_year: int
    model: str
    persona_key: str
    display_name: str
    detailed_voice: str
