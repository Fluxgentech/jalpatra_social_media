"""
AI insights service.
Calls OpenAI GPT-4o-mini to generate lake health analysis for NGO / CSR audiences.
"""

import os
import json
from typing import Optional


def generate_insights(lake_name: str, metrics: dict, time_series: list) -> dict:
    """
    Call Claude claude-haiku-4-5 with current satellite metrics and time series data.
    Returns:
        {
            "health": str,
            "health_status": "good" | "moderate" | "poor" | "critical",
            "interventions": [str, ...],
            "csr_opportunity": str,
        }
    """
    from typing import Optional  # noqa: F401

    api_key = os.getenv("EMERGENT_LLM_KEY", "") or os.getenv("OPENAI_API_KEY", "")
    if not api_key:
        return _fallback_insights(lake_name, metrics)

    # Build trend summary from time series
    trend_summary = _build_trend_summary(time_series)

    ndwi = metrics.get("ndwi_mean", 0)
    turb = metrics.get("turbidity_mean", 0)
    bga = metrics.get("bga_mean", 0)
    chl = metrics.get("chl_mean", 0)
    tss = metrics.get("tss_mean", 0)
    cloud = metrics.get("cloud_cover", 0)
    water_change = metrics.get("water_area_change")
    sample_count = metrics.get("sample_count", 0)
    date = metrics.get("date", "recent")

    water_change_line = (
        f"- Water spread change (first 3 vs last 3 months): {water_change:+.1f}%"
        if water_change is not None
        else ""
    )

    prompt = f"""You are a senior water resources expert advising NGOs and CSR teams on freshwater lake conservation in India.
You have access to satellite-derived water quality metrics for {lake_name} (data from {date}, cloud cover {cloud:.1f}%).

Current satellite measurements (raw spectral indices from Sentinel-2):
- NDWI (Normalised Difference Water Index): {ndwi:.4f}  (healthy lakes: >0.30; negative = dry/degraded)
- Turbidity index: {turb:.4f}  (higher = more turbid; >0.10 indicates concern)
- BGA (Blue-Green Algae proxy): {bga:.4f}  (>0.10 = elevated cyanobacteria risk)
- Chlorophyll proxy: {chl:.4f}
- TSS (Total Suspended Solids proxy): {tss:.4f}
- Sampled pixels: {sample_count}
{water_change_line}

Trend over ~24 months: {trend_summary}

Guidelines for interpretation:
- NDWI > 0.3: healthy open water; 0.1–0.3: moderate stress or partial cover; <0.1: significant degradation
- Turbidity index > 0.05 suggests high particulate load
- BGA > 0.08 indicates early cyanobacteria proliferation; >0.15 = bloom risk
- Frame insights for Indian NGOs and CSR teams considering lake rejuvenation projects
- Mention WRI India's bathymetry surveys, ASV monitoring services, and satellite-based tracking

Respond ONLY with valid JSON in this exact structure (no markdown, no extra text):
{{
  "health": "2–3 sentence paragraph on overall lake health, explaining what the indices mean for the ecosystem",
  "health_status": "good|moderate|poor|critical",
  "interventions": [
    "Specific, actionable intervention 1 with technical detail",
    "Specific, actionable intervention 2 with technical detail",
    "Specific, actionable intervention 3 with technical detail",
    "Specific, actionable intervention 4 with technical detail"
  ],
  "csr_opportunity": "2–3 sentence paragraph on CSR/NGO opportunity including estimated investment range in INR, ESG/BRSR alignment, and measurable outcomes"
}}"""

    # Use emergentintegrations with Claude Sonnet 4.5 (via Emergent Universal Key)
    import asyncio
    from emergentintegrations.llm.chat import LlmChat, UserMessage
    import uuid as _uuid

    async def _ask():
        chat = LlmChat(
            api_key=api_key,
            session_id=str(_uuid.uuid4()),
            system_message="You are a senior Indian freshwater lake expert. Return ONLY valid JSON, no markdown fences.",
        ).with_model("anthropic", "claude-sonnet-4-5-20250929")
        return await chat.send_message(UserMessage(text=prompt))

    try:
        loop = asyncio.new_event_loop()
        try:
            raw = loop.run_until_complete(_ask())
        finally:
            loop.close()
    except Exception:
        return _fallback_insights(lake_name, metrics)

    raw = (raw or "").strip()
    try:
        parsed = json.loads(raw)
    except json.JSONDecodeError:
        # Try to extract JSON from possible surrounding text
        import re
        match = re.search(r"\{[\s\S]*\}", raw)
        if match:
            parsed = json.loads(match.group())
        else:
            return _fallback_insights(lake_name, metrics)

    return {
        "health": parsed.get("health", ""),
        "health_status": parsed.get("health_status", "moderate"),
        "interventions": parsed.get("interventions", []),
        "csr_opportunity": parsed.get("csr_opportunity", ""),
    }


def _build_trend_summary(time_series: list) -> str:
    if not time_series or len(time_series) < 2:
        return "Insufficient time series data."
    first = time_series[0]
    last = time_series[-1]
    n = len(time_series)
    ndwi_first = first.get("ndwi_mean", 0) or 0
    ndwi_last = last.get("ndwi_mean", 0) or 0
    change = ((ndwi_last - ndwi_first) / abs(ndwi_first)) * 100 if ndwi_first else 0
    direction = "improved" if change > 0 else "declined"
    return (
        f"NDWI {direction} from {ndwi_first:.3f} ({first.get('date')}) "
        f"to {ndwi_last:.3f} ({last.get('date')}) "
        f"over {n} monthly observations ({change:+.1f}% change)."
    )


def _fallback_insights(lake_name: str, metrics: dict) -> dict:
    """Return rule-based insights when Claude API is unavailable."""
    ndwi = metrics.get("ndwi_mean", 0)
    turb = metrics.get("turbidity_mean", 0)
    bga = metrics.get("bga_mean", 0)

    if ndwi >= 0.3 and turb <= 0.05 and bga <= 0.08:
        status = "good"
        health = (
            f"{lake_name} shows healthy water body characteristics with an NDWI of {ndwi:.3f}, "
            f"low turbidity ({turb:.3f}), and minimal blue-green algae activity ({bga:.3f}). "
            "The lake ecosystem appears stable and productive."
        )
    elif ndwi >= 0.1 and turb <= 0.10:
        status = "moderate"
        health = (
            f"{lake_name} exhibits moderate water quality with NDWI of {ndwi:.3f}. "
            f"Turbidity ({turb:.3f}) and BGA ({bga:.3f}) values indicate some stress. "
            "Proactive intervention can prevent further degradation."
        )
    elif ndwi >= 0 and turb <= 0.15:
        status = "poor"
        health = (
            f"{lake_name} is under significant stress: NDWI of {ndwi:.3f} signals reduced water clarity "
            f"and possible encroachment, while turbidity ({turb:.3f}) and BGA ({bga:.3f}) exceed "
            "safe thresholds for freshwater biodiversity. Urgent restoration is warranted."
        )
    else:
        status = "critical"
        health = (
            f"{lake_name} is in critical condition with NDWI of {ndwi:.3f}, very high turbidity "
            f"({turb:.3f}), and elevated BGA ({bga:.3f}). The lake may face severe ecological collapse "
            "without immediate, large-scale intervention."
        )

    interventions = [
        "Deploy ASV-based bathymetric survey to assess current lake volume and sedimentation levels",
        "Install continuous water quality monitoring buoys with real-time BGA and turbidity sensors",
        "Implement stormwater runoff interception infrastructure (silt traps, bioswales) at major inflow points",
        "Initiate quarterly satellite monitoring programme via WRI India to track NDWI and water spread over time",
    ]

    csr_opportunity = (
        f"Restoration of {lake_name} presents a compelling CSR opportunity for regional corporates seeking "
        "measurable environmental outcomes. A 3-year programme estimated at INR 3–7 Cr can deliver documented "
        "NDWI improvements verified through quarterly satellite reports — ideal for BRSR ESG disclosures, "
        "UN SDG 6 commitments, and employee engagement. WRI India can provide project design, ASV monitoring, "
        "and annual impact certification."
    )

    return {
        "health": health,
        "health_status": status,
        "interventions": interventions,
        "csr_opportunity": csr_opportunity,
    }
