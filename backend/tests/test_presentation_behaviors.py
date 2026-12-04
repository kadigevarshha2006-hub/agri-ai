import pytest
from app.services.agronomy_service import AgronomyService
from app.services.query_language import retrieval_query


@pytest.mark.asyncio
@pytest.mark.parametrize("crop,symptoms,match", [
    ("Rice", "The plant looks healthy; no holes.", False),
    ("Rice", "", False), ("Dragon fruit", "stem holes", False),
    ("Rice", "I don't see any lesions", False),
    ("Rice", "stems show dead hearts", True),
])
async def test_symptoms_need_positive_evidence(crop, symptoms, match):
    result = await AgronomyService.diagnose_pest_disease(crop, symptoms=symptoms)
    assert bool(result.get("identified_pest_or_disease")) == match
    assert not result.get("recommended_treatment")


@pytest.mark.parametrize("query", [
    "కోత తర్వాత ధాన్యాన్ని గాలి చొరబడకుండా ఏ సంచుల్లో నిల్వ చేయాలి?",
    "कटाई के बाद अनाज को हवा बंद रखने के लिए कौन से बैग इस्तेमाल कर सकते हैं?",
])
def test_storage_glossary_keeps_topic(query):
    assert "bags" in retrieval_query(query)
    assert "grain" in retrieval_query(query)
