// The equations describe the path used by POST /simulate.
export const MODEL_SECTIONS = [
  {
    id: 'climate',
    title: ['気温と極端降雨', 'Climate and extreme rainfall'],
    source: 'simulation.py · simulate_year §1',
    equations: [
      ['開始年 t₀ からの経過年数 n（年）', 'Years elapsed n since the start year t₀', 'n = t − t₀'],
      ['年平均気温 Tₜ（℃）', 'Annual mean temperature Tₜ (°C)', 'Tₜ = T₀ + αₜ n + εₜ,   εₜ ∼ Normal(0, σ_T²)'],
      ['年降水量 Pₜ（mm/年）', 'Annual precipitation Pₜ (mm/year)', 'Pₜ = max(0, P₀ + εₚ),   εₚ ∼ Normal(0, σ_P²)'],
      ['豪雨の期待回数 λₜ と発生回数 Nₜ（回/年）', 'Expected extreme rainfall rate λₜ and event count Nₜ (events/year)', 'λₜ = max(0, λ₀(1 + αꜰ n)),   Nₜ ∼ Poisson(λₜ)'],
      ['個々の豪雨の雨量 Rᵢ（mm）', 'Rainfall per extreme event Rᵢ (mm)', 'Rᵢ ∼ Gumbel(μ₀, max(0, β₀ + αᵢ n))'],
    ],
    constants: [
      ['t₀', '開始年', 'Start year', '2026'],
      ['T₀', '基準年平均気温', 'Base annual mean temperature', '15.5 °C'],
      ['σ_T', '気温変動の標準偏差', 'Temperature standard deviation', '0.5 °C'],
      ['P₀', '基準年降水量', 'Base annual precipitation', '1700 mm/year'],
      ['σ_P', '年降水量の標準偏差', 'Annual precipitation standard deviation', '50 mm/year'],
      ['λ₀', '豪雨の基準発生率', 'Base extreme event rate', '0.1 events/year'],
      ['μ₀', 'Gumbel 分布の位置', 'Gumbel location', '180 mm'],
      ['β₀', 'Gumbel 分布の基準尺度', 'Base Gumbel scale', '20 mm'],
    ],
    text: [
      'T は年平均気温（℃）、P は年降水量（mm）、N は豪雨の回数、R は1回の豪雨量（mm）です。αꜰ は基準発生率に掛かる相対変化率で、毎年の回数に直接加える値ではありません。',
      'T is annual mean temperature (°C), P is annual rainfall (mm), N is the number of extreme events, and R is rainfall per event (mm). αꜰ is a relative trend applied to the base event rate.',
    ],
    caveat: [
      '係数は教育用の仮定です。豪雨と年降水量は別々に計算するため、豪雨量の合計は年水収支に連動しません。',
      'These are teaching presets. Extreme-event rainfall and annual precipitation are calculated separately.',
    ],
  },
  {
    id: 'water',
    title: ['森林と水収支', 'Forests and water balance'],
    source: 'simulation.py · simulate_year §§3–4',
    equations: [
      ['森林の年間減衰率 dₜ（1/年）', 'Annual forest loss rate dₜ (1/year)', 'dₜ = d₀(1 + k_d αₜ n)'],
      ['森林面積 Fₜ（ha）', 'Forest area Fₜ (ha)', 'Fₜ = clip(Fₜ₋₁(1 − dₜ) + A_{t−τ}, 0, A_b)'],
      ['生活用水需要 Mₜ（mm/年）', 'Municipal water demand Mₜ (mm/year)', 'Mₜ = Mₜ₋₁(1 + εₘ),   εₘ ∼ Normal(0, σ_M²)'],
      ['蒸発散量 ETₜ（mm/年）', 'Evapotranspiration ETₜ (mm/year)', 'ETₜ = ET₀(1 + k_et max(Tₜ − T₀, 0))'],
      ['森林浸透による加算水量 Iₜ（mm/年）', 'Forest infiltration term Iₜ (mm/year)', 'Iₜ = Pₜ · kᵢ · (Fₜ/A_b) · c_i'],
      ['農業取水からの戻り水 R_w（mm/年）', 'Agricultural return flow R_w (mm/year)', 'R_w = A_w · r_w'],
      ['年末の利用可能水量 Wₜ（mm）', 'Water available at year end Wₜ (mm)', 'Wₜ = clip(Wₜ₋₁ + Pₜ − ETₜ − Mₜ − A_w − cᵣ Pₜ + Iₜ + R_w, 0, W_max)'],
    ],
    constants: [
      ['k_d', '昇温による森林減衰の増幅係数', 'Forest decay sensitivity to warming', '0.1 / °C'],
      ['τ', '植林の成熟までの遅れ', 'Tree maturation lag', '30 years'],
      ['A_b', '流域面積', 'Basin area', '10,000 ha'],
      ['σ_M', '生活用水需要の年間変動の標準偏差', 'SD of annual municipal demand growth', '0.01'],
      ['ET₀', '基準蒸発散量', 'Base evapotranspiration', '300 mm/year'],
      ['k_et', '蒸発散量の昇温感度', 'Evapotranspiration sensitivity to warming', '0.05 / °C'],
      ['c_i', '森林浸透項の換算係数', 'Forest infiltration scaling factor', '0.1'],
      ['W_max', '利用可能水量の上限', 'Water storage limit', '3000 mm'],
    ],
    text: [
      'A は各年の植林面積です。水収支では農業取水量 A_w を引き、そのうち戻り水率 r_w に相当する量を足し戻します。clip は値を指定した上下限に収めます。',
      'A is the area planted in a given year. The water balance deducts agricultural withdrawal A_w and adds back the share specified by the return flow fraction r_w. The clip function keeps values within the given bounds.',
    ],
    caveat: [
      '浸透分を別途足すため、設定によっては降水の一部を二重計上します。',
      'Adding infiltration separately can count some rainfall twice.',
    ],
  },
  {
    id: 'crops',
    title: ['農作物生産', 'Crop production'],
    source: 'simulation.py · §§5, 7; utils.py · estimate_rice_yield_loss',
    equations: [
      ['登熟期気温 Tᵣ・至適温度 Tₒ・高温側の変曲点 Tᵦ（℃）', 'Ripening temperature Tᵣ, optimum Tₒ, and high-heat breakpoint Tᵦ (°C)', 'Tᵣ = Tₜ + ΔT_r,   Tₒ = T_{opt} + h,   Tᵦ = T_{break} + h'],
      ['温度による収量損失率 L', 'Fraction of yield lost to temperature L', 'L = clip(k_c max(T_{min} − Tᵣ, 0) + k_h max(min(Tᵣ, Tᵦ) − Tₒ, 0) + k_x max(Tᵣ − Tᵦ, 0), 0, 1)'],
      ['水充足率 S_w と田んぼダムによる収量損失率 L_p', 'Water sufficiency S_w and paddy-dam yield penalty L_p', 'S_w = min(Wₜ/A_w, 1),   L_p = k_p min(Aₚ/A_r, 1)'],
      ['洪水被害を反映した収量 Yₜ（kg/ha）', 'Crop yield Yₜ after flood losses (kg/ha)', 'Yₜ = max(0, Yₘₐₓ(1 − L) S_w (1 − L_p) − k_y Dₜ)'],
      ['当年投資を加えたR&D残高 I_pre と閾値 θ_t', 'R&D balance I_pre after adding this year’s investment, and threshold θ_t', 'I_pre = I_{t−1} + c_R p_R,   θ_t ∼ Normal(μ_R, σ_R²)'],
      ['閾値を超えた回数 m_t に応じた年末耐熱性 h_t（℃）', 'Year-end heat tolerance h_t (°C) after crossing the threshold m_t times', 'h_t = min(h_max, h_{t−1} + m_t Δh)'],
    ],
    constants: [
      ['ΔT_r', '年平均気温から登熟期気温への加算', 'Ripening temperature offset', '6 °C'],
      ['T_min', '低温損失のしきい値', 'Cold-loss threshold', '20 °C'],
      ['T_opt', '基準至適温度', 'Base optimum', '22 °C'],
      ['T_break', '高温側の基準変曲点', 'Base high-heat breakpoint', '30 °C'],
      ['k_c, k_h, k_x', '低温・高温・強い高温の損失勾配', 'Cold, heat and extreme heat loss slopes', '0.10, 0.04, 0.10 / °C'],
      ['A_r', '水田面積', 'Rice paddy area', '2000 ha'],
      ['c_R', '農業R&D 1点当たりの年間投資残高加算', 'Annual R&D balance added per allocation point', '2'],
      ['μ_R, σ_R', '投資閾値の平均・標準偏差', 'Mean and standard deviation of the investment threshold', '25, 0.5'],
      ['Δh, h_max', '耐熱性の増分・上限', 'Heat tolerance gain and cap', '0.2 °C, 2.5 °C'],
    ],
    text: [
      '収量計算に使う h は年初の耐熱性 h_{t−1} です。農業R&Dの配分 p_R を投資残高に加え、閾値に達するたびにその額を残高から引き、耐熱性を引き上げます。残額は翌年に持ち越し、上限に達した年はゼロにします。引き上げは翌年の至適温度 Tₒ と変曲点 Tᵦ に反映されます。',
      'The yield calculation uses heat tolerance h_{t−1} at the start of the year. R&D allocation p_R adds to the investment balance. Each threshold crossing deducts the threshold from the balance and raises tolerance. The remaining balance carries forward, or resets at the cap. Higher tolerance shifts next year’s optimum Tₒ and breakpoint Tᵦ.',
    ],
    caveat: [
      '既定の k_y では、洪水被害1億円で収量が1,000 kg/ha減ります。実際の水稲被害は浸水深・継続時間・生育段階に左右されます。',
      'At the default k_y, ¥100 million in flood damage subtracts 1,000 kg/ha. Field estimates depend on inundation depth, duration, and growth stage.',
    ],
  },
  {
    id: 'flood',
    title: ['洪水被害と防災', 'Flood damage and preparedness'],
    source: 'simulation.py · simulate_year §§6–7, 10',
    equations: [
      ['森林による越流補正 fₜ と田んぼダムの貯留効果 Hₚ（mm）', 'Forest adjustment fₜ and paddy-dam storage Hₚ (mm)', 'fₜ = kꜰ (Fₜ/A_b − q_f),   Hₚ = H_max min(Aₚ/A_r, 1)'],
      ['豪雨1回当たりの越流相当量 Oᵢ（mm）', 'Overflow proxy Oᵢ per extreme event (mm)', 'Oᵢ = max(Rᵢ − Hₗ − Hₚ, 0)(1 − fₜ)'],
      ['豪雨規模による対策効果の補正 sᵢ', 'Adjustment for event severity sᵢ', 'sᵢ = 1 / (1 + exp(−k_s(Oᵢ − O_mid)))'],
      ['年間洪水被害額 Dₜ（円）', 'Annual flood damage Dₜ (JPY)', 'Dₜ = max(0, Σᵢ kᴅ Oᵢ (1 − Cₜ₋₁(1 − sᵢ))(1 − Qₜ(1 − sᵢ)))'],
      ['年末の住民防災能力 Cₜ', 'Resident preparedness at year end Cₜ', 'Cₜ = clip((1 − d_c) Cₜ₋₁ + k_train p꜀, 0, C_max)'],
    ],
    constants: [
      ['q_f', '基準森林率', 'Reference forest share', '0.50'],
      ['H_max', '田んぼダム効果の上限', 'Maximum paddy-dam storage', '10 mm'],
      ['k_s', '対策効果の補正曲線の勾配係数', 'Steepness of severity adjustment', '0.02 / mm'],
      ['O_mid', '対策効果の補正曲線の中点', 'Midpoint of severity adjustment', '200 mm'],
      ['d_c', '防災能力の年間減衰率', 'Annual preparedness loss rate', '0.05 / year'],
      ['k_train', '訓練1点当たりの年間効果', 'Annual preparedness gain per training point', '0.02 / pt'],
      ['C_max', '住民防災能力の上限', 'Maximum resident preparedness', '0.99'],
    ],
    text: [
      'O は豪雨ごとの越流相当量（mm）、Hₗ は堤防の追加防御水準、Hₚ は田んぼダム貯留の換算値、f は森林面積の補正、kᴅ は円/mmです。C は防災能力、p꜀ は訓練への配分ポイント、Q は安全側住宅数を移転前の総住宅数で割ったモデル内比率です。堤防は累積投資が年ごとの閾値（平均20、標準偏差0.2）に達すると年に最大1回、20 mm増えます。',
      'O is an overflow proxy (mm), Hₗ is added levee protection, Hₚ is paddy storage, f adjusts for forest area, and kᴅ is yen/mm. C is preparedness, p꜀ is training allocation, and Q is the modeled ratio of safe-area homes to total homes before that year’s relocation. Levees increase by 20 mm at most once per year when cumulative investment reaches the sampled threshold (mean 20, SD 0.2).',
    ],
    caveat: [
      '雨量から求めた簡易被害額です。河道流量や地点ごとの浸水深は計算しません。',
      'This is a rainfall-based damage estimate. It does not calculate river flow or local flood depths.',
    ],
  },
  {
    id: 'ecosystem',
    title: ['生態系指標', 'Ecosystem index'],
    source: 'simulation.py · simulate_year §8',
    equations: [
      ['森林率 S_f と生態系向け水量の充足率 S_e', 'Forest share S_f and ecosystem water sufficiency S_e', 'S_f = Fₜ/A_b,   S_e = min(Wₜ/W_e, 1)'],
      ['堤防による人為圧力の少なさ S_h', 'Freedom from human pressure S_h, based on levees', 'S_h = clip(2 − 0.01 Hₗ, 0, 1)'],
      ['3項目を同じ重みで平均し、堤防分を減点した生態系指標 Eₜ（%）', 'Ecosystem index Eₜ (%): equal-weight mean of three terms, minus a levee penalty', 'Eₜ = max(0, 100/3 × (0.7 S_f + S_e + S_h) − kₑ Hₗ)'],
    ],
    constants: [
      ['W_e', '水量項が上限に達する値', 'Water level at which the contribution saturates', '800 mm'],
    ],
    text: [
      '森林、水量、人為圧力を同じ重みで合成します。森林率には0.7を掛けます。堤防の追加防御水準 Hₗ は kₑ による減点に加え、100 mmを超えると S_h も下げます。',
      'Forest cover, water and human pressure have equal weights. Forest share is multiplied by 0.7. Added levee protection Hₗ incurs the kₑ penalty and also lowers S_h once it exceeds 100 mm.',
    ],
    caveat: [
      '森林率と水量は、生息地の質や河川流量の季節変化を表しません。重みと0.7の係数は教育用の仮定です。',
      'Forest share and stored water do not capture habitat quality or seasonal river flow. The equal weights and the 0.7 factor are teaching assumptions.',
    ],
  },
  {
    id: 'budget',
    title: ['政策ポイントと予算', 'Policy points and budget'],
    source: 'simulation.py · calculate_budget_components, §11; frontend · budget.js',
    equations: [
      ['利用可能な政策予算 B（ポイント）', 'Available policy budget B (points)', 'B = max(0, B₀ − ΔBₚₒₚ − ΔBₘₒᵥₑ − D̄ₚᵣₑᵥ/J_p)'],
      ['年間政策費 K（円/年）', 'Annual policy spending K (JPY/year)', 'K = J_p × Σⱼ pⱼ'],
      ['移転先の維持費による予算減少 ΔBₘₒᵥₑ（ポイント）', 'Budget reduction for relocated infrastructure ΔBₘₒᵥₑ (points)', 'ΔBₘₒᵥₑ = max(0, pₘₒᵥₑ − p_free) × T_turn × J_maint/J_move'],
    ],
    constants: [
      ['B₀', '基準政策予算', 'Base policy budget', '10 pt'],
      ['J_p', '政策1点当たりの年間費用', 'Annual cost per policy point', '20,000,000 JPY'],
      ['p_free', '維持費が発生しない累積移転ポイント', 'Relocation points exempt from maintenance', '1 pt'],
      ['T_turn', '1ターンの年数', 'Years per turn', '25 years'],
      ['J_maint', '移転1戸当たりの年間維持費', 'Annual maintenance per relocated home', '10,000 JPY'],
      ['J_move', '1戸当たりの移転費用', 'Cost per home relocated', '975,000 JPY'],
    ],
    text: [
      'B は利用可能ポイント、K は年間政策費、pₘₒᵥₑ は住宅移転に投じた累積ポイントです。人口倍率は2026/2050/2075/2100年の1.00/0.85/0.68/0.52を線形補間します。累積移転が1点を超えた分には維持費を課し、前ターンの年平均洪水被害も予算から差し引きます。画面はターン開始時に整数へ丸めて配分上限に使います。',
      'B is available points, K is annual spending, and pₘₒᵥₑ is the cumulative relocation allocation. Population multipliers interpolate 1.00/0.85/0.68/0.52 in 2026/2050/2075/2100. Maintenance applies to cumulative relocation beyond one point. Average annual flood damage in the preceding turn is also deducted. The UI rounds the turn-start budget to an integer for allocations.',
    ],
    caveat: [
      '既存の住民負担指標には異なる金額単位が含まれます。世帯当たりの実額には使えません。',
      'The legacy resident burden field mixes units and cannot be read as household spending.',
    ],
  },
]

export const MODEL_REFERENCES = [
  ['IPCC AR6 WGI (2021) · Cross-Chapter Box 1.4, Table 1', 'https://www.ipcc.ch/report/ar6/wg1/chapter/chapter-1/'],
  ['IPCC AR6 WGI (2021) · Summary for Policymakers', 'https://www.ipcc.ch/report/ar6/wg1/chapter/summary-for-policymakers/'],
  ['Zhao et al. (2017) · Temperature increase reduces global yields of major crops', 'https://doi.org/10.1073/pnas.1701762114'],
  ['Huizinga et al. (2017) · Global flood depth-damage functions', 'https://publications.jrc.ec.europa.eu/repository/handle/JRC105688'],
  ['Bill-Weilandt et al. (2026) · Flood damage functions for rice', 'https://nhess.copernicus.org/articles/26/925/2026/'],
  ['Poff et al. (1997) · The Natural Flow Regime', 'https://doi.org/10.2307/1313099'],
  ['OECD / EC-JRC (2008) · Handbook on Constructing Composite Indicators', 'https://doi.org/10.1787/9789264043466-en'],
]
