"""Vocabulary expansion for common Telugu/Hindi questions against English passages."""
import re

TERMS = {
    "post harvest": ("కోత తర్వాత", "కోత తరువాత", "कटाई के बाद"),
    "store grain": ("ధాన్య", "అనాజ", "अनाज", "धान्य"),
    "storage": ("నిల్వ", "भंडार", "भण्डार", "संग्रह"),
    "airtight hermetic": ("గాలి చొరబడ", "గాలి చేర", "हवा बंद", "हवाबंद", "वायुरोधी"),
    "bags": ("సంచ", "బ్యాగ", "बैग", "बोरिय", "थैल"),
    "rice paddy": ("వరి", "धान की", "चावल"), "maize": ("మొక్కజొన్న", "मक्का"),
    "cotton": ("పత్తి", "कपास"), "chilli": ("మిరప", "मिर्च"),
    "groundnut": ("వేరుశెనగ", "मूंगफली"), "wheat": ("గోధుమ", "गेहूँ", "गेहूं"),
    "sugarcane": ("చెరకు", "गन्ना"), "mango": ("మామిడి", "आम के"),
    "soil": ("నేల", "మట్టి", "मिट्टी", "मृदा"), "soil pH": ("పిహెచ్", "పీహెచ్", "पीएच"),
    "fertilizer nutrients": ("ఎరువు", "ఎరువుల", "खाद", "उर्वरक"),
    "irrigation": ("నీటిపారుదల", "సాగునీ", "సేద్యం నీ", "सिंचाई"),
    "drip": ("బిందు", "డ్రిప్", "टपक", "ड्रिप"), "weeds": ("కలుపు", "खरपतवार"),
    "organic farming": ("సేంద్రీయ", "जैविक"), "scheme": ("పథక", "योजना"),
    "PM KISAN benefits": ("పీఎం కిసాన్", "పిఎం కిసాన్", "पीएम किसान", "पीएम-किसान"),
    "soil moisture sensor": ("తేమ సెన్స", "नमी सेंसर"),
    "dragon fruit": ("డ్రాగన్ ఫ్రూట్", "ड्रैगन फ्रूट"), "hand pollination": ("పరాగసంపర్క", "परागण"),
}


def retrieval_query(question: str) -> str:
    if not re.search(r"[\u0900-\u097f\u0c00-\u0c7f]", question):
        return question
    tokens = re.findall(r"[a-zA-Z][a-zA-Z0-9-]*|[0-9]+(?:\.[0-9]+)?", question)
    terms = [term for term, aliases in TERMS.items() if any(alias in question for alias in aliases)]
    # Keep the original words for native-language documents and avoid turning an
    # unsupported question into a high-scoring query merely from one crop name.
    if len(terms) < 2:
        return question
    return " ".join(terms + tokens)
