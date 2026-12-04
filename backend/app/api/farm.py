from typing import Optional, List
import re
import math
from datetime import date
from fastapi import APIRouter, Depends, status, Query, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.connection import get_db
from app.models.user import User
from app.api.deps import get_current_user, require_farmer
from app.schemas.farm import (
    FarmProfileCreateUpdate,
    FarmProfileResponse,
    CostCalculationRequest,
    CostCalculationResponse,
    FarmExpenseCreate,
    FarmExpenseResponse,
    PaginatedExpensesResponse,
    CropTaskCreate,
    CropTaskUpdate,
    CropTaskResponse,
)
from app.services.farm_service import FarmService
from app.services.agronomy_service import AgronomyService

router = APIRouter(prefix="/api/farm", tags=["Farmer Tools & Farm Management"])


# ---------------------------------------------------------
# 1. Farm Profile Management
# ---------------------------------------------------------
@router.get(
    "/profile",
    response_model=FarmProfileResponse,
    summary="Get authenticated farmer's profile",
)
async def get_farm_profile(
    current_user: User = Depends(require_farmer),
    db: AsyncSession = Depends(get_db),
):
    """Retrieves the authenticated farmer's soil, location, and crop profile."""
    return await FarmService.get_profile(db=db, user_id=current_user.id)


@router.put(
    "/profile",
    response_model=FarmProfileResponse,
    summary="Create or update farmer profile",
)
async def update_farm_profile(
    payload: FarmProfileCreateUpdate,
    current_user: User = Depends(require_farmer),
    db: AsyncSession = Depends(get_db),
):
    """Creates or updates the authenticated farmer's farm profile."""
    return await FarmService.create_or_update_profile(
        db=db,
        user_id=current_user.id,
        payload=payload,
    )


# ---------------------------------------------------------
# 2. Cultivation Cost Calculator
# ---------------------------------------------------------
@router.post(
    "/calculate-cost",
    response_model=CostCalculationResponse,
    summary="Calculate comprehensive crop cultivation cost and projected profit",
)
async def calculate_cultivation_cost(
    payload: CostCalculationRequest,
    current_user: User = Depends(get_current_user),
):
    """
    Calculates detailed agricultural expenditure, per-acre cost breakdown,
    projected yield, and estimated profit margins using exact Decimal arithmetic.
    """
    return FarmService.calculate_cost(payload=payload)


# ---------------------------------------------------------
# 3. Farm Expense Tracker
# ---------------------------------------------------------
@router.get(
    "/expenses",
    response_model=PaginatedExpensesResponse,
    summary="Get farmer's expense records with category and crop filters",
)
async def get_farm_expenses(
    crop_name: Optional[str] = Query(None, description="Filter by crop name (e.g. Groundnut, Paddy)"),
    category: Optional[str] = Query(None, description="Filter by category (Seeds, Fertilizer, Labor, etc.)"),
    start_date: Optional[date] = Query(None, description="Filter expenses from this date"),
    end_date: Optional[date] = Query(None, description="Filter expenses until this date"),
    page: int = Query(1, ge=1),
    size: int = Query(50, ge=1, le=200),
    current_user: User = Depends(require_farmer),
    db: AsyncSession = Depends(get_db),
):
    """Retrieves paginated and filtered farm expenses with aggregated total amount."""
    return await FarmService.get_expenses(
        db=db,
        user_id=current_user.id,
        crop_name=crop_name,
        category=category,
        start_date=start_date,
        end_date=end_date,
        page=page,
        size=size,
    )


@router.post(
    "/expenses",
    response_model=FarmExpenseResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Record a new farm expense",
)
async def create_farm_expense(
    payload: FarmExpenseCreate,
    current_user: User = Depends(require_farmer),
    db: AsyncSession = Depends(get_db),
):
    """Records a new farm expenditure (seed, fertilizer, pesticide, labor, etc.)."""
    return await FarmService.create_expense(
        db=db,
        user_id=current_user.id,
        payload=payload,
    )


@router.delete(
    "/expenses/{expense_id}",
    status_code=status.HTTP_200_OK,
    summary="Delete a farm expense entry",
)
async def delete_farm_expense(
    expense_id: int,
    current_user: User = Depends(require_farmer),
    db: AsyncSession = Depends(get_db),
):
    """Deletes an expense entry owned by the authenticated farmer."""
    await FarmService.delete_expense(db=db, user_id=current_user.id, expense_id=expense_id)
    return {"detail": f"Expense #{expense_id} deleted successfully."}


# ---------------------------------------------------------
# 4. Crop Task Scheduler
# ---------------------------------------------------------
@router.get(
    "/tasks",
    response_model=List[CropTaskResponse],
    summary="Get scheduled farm and crop tasks",
)
async def get_crop_tasks(
    crop_name: Optional[str] = Query(None, description="Filter by crop name"),
    is_completed: Optional[bool] = Query(None, description="Filter by completion status"),
    start_date: Optional[date] = Query(None, description="Filter tasks from this date"),
    end_date: Optional[date] = Query(None, description="Filter tasks until this date"),
    current_user: User = Depends(require_farmer),
    db: AsyncSession = Depends(get_db),
):
    """Retrieves the farmer's scheduled crop activities and agronomic reminders."""
    return await FarmService.get_tasks(
        db=db,
        user_id=current_user.id,
        crop_name=crop_name,
        is_completed=is_completed,
        start_date=start_date,
        end_date=end_date,
    )


@router.post(
    "/tasks",
    response_model=CropTaskResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Schedule a new crop task or reminder",
)
async def create_crop_task(
    payload: CropTaskCreate,
    current_user: User = Depends(require_farmer),
    db: AsyncSession = Depends(get_db),
):
    """Schedules an agronomic activity (irrigation, fertilization, spraying, weeding)."""
    return await FarmService.create_task(
        db=db,
        user_id=current_user.id,
        payload=payload,
    )


@router.patch(
    "/tasks/{task_id}",
    response_model=CropTaskResponse,
    summary="Update task status or details",
)
async def update_crop_task(
    task_id: int,
    payload: CropTaskUpdate,
    current_user: User = Depends(require_farmer),
    db: AsyncSession = Depends(get_db),
):
    """Updates completion status, priority, or execution date for a task."""
    return await FarmService.update_task(
        db=db,
        user_id=current_user.id,
        task_id=task_id,
        payload=payload,
    )


# ---------------------------------------------------------
# 5. AgriAI Master Agricultural Modules & Dashboard Data
# ---------------------------------------------------------

@router.get("/stats", summary="Get AgriAI dashboard statistics")
async def get_dashboard_stats():
    """Return the example counts used by older dashboard clients."""
    return {
        "source_mode": "sample",
        "total_queries": 24,
        "total_queries_change": "+12% this week",
        "documents_processed": 8,
        "documents_processed_change": "+2% this week",
        "crop_recommendations": 5,
        "crop_recommendations_change": "+3% this week",
        "pest_alerts": 3,
        "pest_alerts_change": "+1% this week",
        "irrigation_tips": 6,
        "irrigation_tips_change": "+4% this week",
    }


@router.get("/weather", summary="Get sample weather")
async def get_weather(location: str = Query("Hyderabad", description="Farming location or district")):
    """Sample weather for the demonstration dashboard."""
    return {
        "location": location,
        "source_mode": "sample",
        "temperature": 28,
        "condition": "Partly Cloudy",
        "humidity": 68,
        "wind_speed": 12,
        "wind_unit": "km/h",
        "rainfall": 0,
        "rainfall_unit": "mm",
        "soil_temperature": "24°C",
        "uv_index": 6,
        "advisory": "Sample weather display.",
    }


@router.get("/market-prices", summary="Get sample commodity prices")
async def get_market_prices():
    """Example prices for the dashboard preview."""
    return {
        "date": None,
        "source_mode": "sample",
        "market": "Regional Agricultural Produce Market Committee (APMC)",
        "items": [
            {
                "crop": "Rice",
                "price": 2100,
                "unit": "₹/qtl",
                "trend": "+1%",
                "trend_direction": "up",
                "market_location": "Hyderabad APMC",
                "variety": "Sona Masoori",
            },
            {
                "crop": "Maize",
                "price": 2250,
                "unit": "₹/qtl",
                "trend": "+2%",
                "trend_direction": "up",
                "market_location": "Warangal APMC",
                "variety": "Yellow Hybrid",
            },
            {
                "crop": "Cotton",
                "price": 6400,
                "unit": "₹/qtl",
                "trend": "-1%",
                "trend_direction": "down",
                "market_location": "Adilabad APMC",
                "variety": "Medium Staple",
            },
            {
                "crop": "Groundnut",
                "price": 5850,
                "unit": "₹/qtl",
                "trend": "+0.5%",
                "trend_direction": "up",
                "market_location": "Kurnool APMC",
                "variety": "Bold Pods",
            },
            {
                "crop": "Red Gram",
                "price": 7200,
                "unit": "₹/qtl",
                "trend": "+1.8%",
                "trend_direction": "up",
                "market_location": "Gulbarga APMC",
                "variety": "G-3",
            },
        ],
    }


@router.get("/alerts", summary="Get recent farm and pest alerts")
async def get_farm_alerts():
    return {"source_mode": "sample", "alerts": []}


@router.get("/recent-queries", summary="Get recent farmer questions")
async def get_recent_queries():
    """Sample questions for dashboard previews."""
    return {
        "source_mode": "sample",
        "queries": [
            {
                "id": 1,
                "category": "fertilizer",
                "question": "Best fertilizer for paddy crop",
                "time": "Today, 10:24 AM",
                "badge_color": "green",
            },
            {
                "id": 2,
                "category": "pest",
                "question": "How to control rice stem borer?",
                "time": "Yesterday, 04:12 PM",
                "badge_color": "red",
            },
            {
                "id": 3,
                "category": "irrigation",
                "question": "Drip irrigation setup for tomato",
                "time": "Yesterday, 11:32 AM",
                "badge_color": "blue",
            },
            {
                "id": 4,
                "category": "scheme",
                "question": "PM-KISAN scheme details",
                "time": "2 days ago",
                "badge_color": "purple",
            },
            {
                "id": 5,
                "category": "soil",
                "question": "Soil pH value for maize",
                "time": "2 days ago",
                "badge_color": "green",
            },
        ]
    }


@router.get("/schemes", summary="Government scheme directory")
async def get_government_schemes(category: Optional[str] = None):
    schemes = [{'id': 'pm-kisan', 'name': 'PM-KISAN (Pradhan Mantri Kisan Samman Nidhi)', 'category': 'Direct Income Support', 'official_url': 'https://pmkisan.gov.in'}, {'id': 'pmfby', 'name': 'PMFBY (Pradhan Mantri Fasal Bima Yojana)', 'category': 'Crop Insurance', 'official_url': 'https://pmfby.gov.in'}, {'id': 'pmksy', 'name': 'PMKSY (Pradhan Mantri Krishi Sinchayee Yojana) - Per Drop More Crop', 'category': 'Irrigation & Water Conservation', 'official_url': 'https://pmksy.gov.in'}, {'id': 'soil-health', 'name': 'Soil Health Card Scheme', 'category': 'Soil Testing & Fertility', 'official_url': 'https://soilhealth.dac.gov.in'}, {'id': 'smam', 'name': 'SMAM (Sub-Mission on Agricultural Mechanization)', 'category': 'Farm Machinery Subsidy', 'official_url': 'https://agrimachinery.nic.in'}]
    if category:
        schemes = [s for s in schemes if category.lower() in s["category"].lower()]
    return {"schemes": schemes, "total": len(schemes)}


@router.post("/recommend-crops", summary="Calculate agronomic crop recommendations")
async def recommend_crops(data: dict):
    """
    Filter example crop profiles using the supplied soil type, pH and rainfall.
    """
    soil_type = (data.get("soil_type") or "Loamy").lower()
    ph = float(data.get("soil_ph") or 6.8)
    season = (data.get("season") or "Kharif").capitalize()
    rainfall = float(data.get("rainfall") or 850)

    recommendations = []

    # Sample categories illustrate filtering on the form inputs.
    for name, matches in [("Rice (Paddy)", rainfall >= 600 and 5.5 <= ph <= 7.8),
                          ("Maize (Corn)", 6.0 <= ph <= 7.5), ("Groundnut (Peanut)", 6 <= ph <= 7.8),
                          ("Cotton", "black" in soil_type or "clay" in soil_type)]:
        if matches:
            recommendations.append({"name": name, "suitability": "Matched sample conditions",
                                    "source": "Project example rules"})

    return {
        "status": "success",
        "season": season,
        "soil_type": soil_type,
        "soil_ph": ph,
        "recommendations": recommendations,
        "rationale": [
            f"Suitable soil pH range evaluated ({ph})",
            f"Regional rainfall pattern matched ({rainfall} mm)",
            "Demonstration rules only",
        ],
    }


def _example_area(data: dict) -> float:
    area = next((data[k] for k in ("cultivation_area", "land_area", "area") if k in data), 1)
    try:
        area = float(area)
    except (TypeError, ValueError):
        raise HTTPException(422, "Area must be a positive number.")
    if not math.isfinite(area) or area <= 0:
        raise HTTPException(422, "Area must be a finite positive number.")
    return area


@router.post("/fertilizer-guidance", summary="Convert example nutrient targets to product mass")
@router.post("/fertilizer/calculate", summary="Convert example nutrient targets to product mass (alias)")
async def get_fertilizer_guidance(data: dict):
    """Convert the example targets entered in the form to product quantities."""
    try:
        return AgronomyService.calculate_fertilizer_plan(
            crop=data.get("crop") or data.get("target_crop") or "Rice",
            growth_stage=data.get("growth_stage") or data.get("growthStage") or "Basal / Sowing",
            soil_type=data.get("soil_type") or data.get("soilType") or "Clay loam",
            soil_ph=float(data.get("soil_ph") or data.get("soilPh") or 6.8),
            soil_test_npk=data.get("soil_test_npk") or data.get("soilTestNPK"),
            cultivation_area=_example_area(data),
            area_unit=data.get("area_unit") or data.get("areaUnit") or "acre",
            farm_location=data.get("farm_location") or data.get("location") or "Telangana",
            variety=data.get("variety") or data.get("crop_variety"),
            irrigation_method=data.get("irrigation_method") or data.get("irrigationMethod") or "Surface / Furrow",
            previous_fertilizer=data.get("previous_fertilizer"),
            nutrient_targets=data.get("nutrient_targets"),
            language=data.get("language") or "English",
        )
    except (ValueError, TypeError, OverflowError) as error:
        raise HTTPException(422, "Enter finite numeric values for the calculator inputs.") from error


@router.post("/irrigation-advice", summary="Calculate water volume from depth and area")
@router.post("/irrigation/schedule", summary="Calculate water volume from depth and area (alias)")
async def get_irrigation_advice(data: dict):
    """Calculate volume for the entered area and water depth."""
    try:
        return AgronomyService.calculate_irrigation_schedule(
            crop=data.get("crop") or "Rice",
            growth_stage=data.get("growth_stage") or data.get("growthStage") or "Vegetative Stage",
            soil_type=data.get("soil_type") or data.get("soilType") or "Loamy",
            soil_moisture=data.get("soil_moisture") or data.get("soilMoisture") or "Normal",
            farm_location=data.get("farm_location") or data.get("location") or "Telangana",
            cultivation_area=_example_area(data),
            irrigation_method=data.get("irrigation_method") or data.get("irrigationMethod") or "Drip Irrigation",
            weather_condition=data.get("weather_condition") or data.get("weatherCondition") or "Partly Cloudy",
            water_depth_mm=data.get("water_depth_mm", 1),
            rainfall_info=data.get("rainfall_info") or data.get("rainfall") or "0 mm (Normal dry spell)",
            language=data.get("language") or "English",
        )
    except (ValueError, TypeError, OverflowError) as error:
        raise HTTPException(422, "Enter finite numeric values for the calculator inputs.") from error


@router.post("/pest-control", summary="Compare reported symptoms with project examples")
@router.post("/pest/diagnose", summary="Compare reported symptoms with project examples (alias)")
async def diagnose_pest_disease(
    data: dict,
    db: AsyncSession = Depends(get_db),
):
    """Look for matching symptom descriptions in the example catalogue."""
    return await AgronomyService.diagnose_pest_disease(
        crop=data.get("crop") or "Rice",
        affected_part=data.get("affected_part") or data.get("affectedPart") or "Leaves",
        symptoms=data.get("symptoms") or data.get("observed_symptoms") or "",
        variety=data.get("variety") or data.get("crop_variety"),
        growth_stage=data.get("growth_stage") or data.get("growthStage"),
        location=data.get("location") or data.get("farm_location"),
        language=data.get("language") or "English",
        db=db,
    )


@router.post("/summarize", summary="Summarize agricultural document or article")
async def summarize_document(data: dict):
    """Extract opening sentences from user-supplied text."""
    content = data.get("content")
    if not isinstance(content, str) or not content.strip():
        raise HTTPException(422, "Provide document text to summarize.")
    sentences = re.split(r"(?<=[.!?।])\s+|\n+", content.strip())
    highlights = list(dict.fromkeys(sentence.strip() for sentence in sentences if sentence.strip()))[:5]
    return {"title": data.get("title") or "Document summary", "summary": " ".join(highlights),
            "key_takeaways": highlights, "target_crops": [], "governing_body": None}
