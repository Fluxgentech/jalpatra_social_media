"""Claude Sonnet 4.5 integration for lake health insight generation."""

import json
import os
import re
from emergentintegrations.llm.chat import LlmChat, UserMessage


SYSTEM_MESSAGE = """You are Dr. Aditi Sharma, an expert limnologist and remote-sensing scientist analyzing Indian lake ecosystems using multi-year Sentinel satellite data.

You produce concise, actionable ecological reports. You NEVER speculate beyond the data given. You always cite the observed metric changes to justify each insight.

Return ONLY a valid JSON object matching this exact schema (no markdown, no code fences, no preamble):
{
  "executive_summary": "2-3 sentence overall verdict on the lake's 5-year trajectory",
  "key_findings": [
    {"title": "short title", "detail": "1-2 sentence data-backed observation", "severity": "low|medium|high|critical"}
  ],
  "surface_area_insight": "1-2 sentences about area variation and its causes",
  "water_quality_insight": "1-2 sentences interpreting NDWI, turbidity, chlorophyll",
  "weed_algae_insight": "1-2 sentences about weed/algal coverage trend",
  "trend_verdict": "improving | stable | degrading | severely_degrading",
  "root_causes": ["cause 1", "cause 2", "cause 3"],
  "action_items": [
    {"priority": "immediate|short_term|long_term", "action": "specific action", "responsible": "who should do it", "impact": "expected outcome"}
  ],
  "community_message": "1-2 sentence emotional, share-worthy message for social media (~180 chars)"
}

Provide 4-6 key_findings and 5-8 action_items. Be specific to Indian ecological context (monsoon patterns, urban runoff, eutrophication, encroachment, invasive water hyacinth Eichhornia, etc.)."""


def _extract_json(text: str) -> dict:
    # Try direct parse first
    try:
        return json.loads(text)
    except Exception:
        pass
    # Extract first {...} block
    match = re.search(r'\{.*\}', text, re.DOTALL)
    if match:
        try:
            return json.loads(match.group(0))
        except Exception:
            pass
    raise ValueError(f"Could not parse JSON from LLM output: {text[:400]}")


async def generate_lake_report(lake_name: str, state: str, summary: dict, timeseries: list, session_id: str) -> dict:
    api_key = os.environ.get("EMERGENT_LLM_KEY")
    if not api_key:
        raise RuntimeError("EMERGENT_LLM_KEY not configured")

    chat = LlmChat(
        api_key=api_key,
        session_id=session_id,
        system_message=SYSTEM_MESSAGE,
    ).with_model("anthropic", "claude-sonnet-4-5-20250929")

    prompt = f"""LAKE: {lake_name}, {state}
ANALYSIS PERIOD: {summary['start_period']} → {summary['end_period']} (5 years of Sentinel-2 quarterly composites)

KEY METRIC CHANGES:
- Surface area: {summary['surface_area_start_km2']} → {summary['surface_area_end_km2']} km² ({summary['surface_area_change_pct']:+.2f}%)
- NDWI (water index): {summary['ndwi_start']} → {summary['ndwi_end']} (Δ {summary['ndwi_change']:+.3f})
- Turbidity: {summary['turbidity_start_ntu']} → {summary['turbidity_end_ntu']} NTU (Δ {summary['turbidity_change_ntu']:+.2f})
- Weed/algae coverage: {summary['weed_coverage_start_pct']}% → {summary['weed_coverage_end_pct']}% (Δ {summary['weed_coverage_change_pct']:+.2f}%)
- Chlorophyll-a: {summary['chlorophyll_start']} → {summary['chlorophyll_end']} mg/m³
- Computed health score: {summary['health_score']}/100 ({summary['health_status']})

QUARTERLY TIME-SERIES (JSON):
{json.dumps(timeseries, indent=2)}

Analyze the trajectory and produce your JSON report per schema. Focus on WHY things changed and WHAT concrete actions authorities, citizens, and NGOs should take."""

    response = await chat.send_message(UserMessage(text=prompt))
    return _extract_json(response)
