import math
import re
from typing import Dict, Any, List, Optional
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.logging import logger
from app.services.vector_search import VectorSearchService

# ==============================================================================
# MULTILINGUAL AGRONOMIC KNOWLEDGE BASE & DYNAMIC ENGINE
# ==============================================================================

# ------------------------------------------------------------------------------
# Example symptom vocabulary for educational matching
# ------------------------------------------------------------------------------
PEST_DISEASE_DB = {
    "rice": [
        {
            "id": "rice_stem_borer",
            "name": "Yellow Stem Borer",
            "scientific_name": "Scirpophaga incertulas",
            "keywords": [
                "dead",
                "heart",
                "hole",
                "stem",
                "borer",
                "white ear",
                "drying"
            ],
            "symptoms": {
                "English": "Central shoots dry up producing 'dead hearts' during vegetative stage, and 'white ears' with empty chaffy grains during flowering stage. Exit holes visible on the lower stem.",
                "Telugu": "శాకీయ దశలో పిలకలు ఎండిపోయి 'డెడ్ హార్ట్స్' (చచ్చిన పిలకలు), చిరుపొట్ట లేదా ఈనె దశలో 'తెల్ల కంకులు' ఏర్పడతాయి. కాండంపై చిన్న రంధ్రాలు కనిపిస్తాయి.",
                "Hindi": "वानस्पतिक अवस्था में तने के अंदर कीट खाने से 'डेड हार्ट' और बाली निकलने पर 'सफेद बालियां' (सूखी बालियां) बनती हैं। तने के निचले हिस्से पर छेद दिखाई देते हैं।"
            }
        },
        {
            "id": "rice_blast",
            "name": "Rice Blast",
            "scientific_name": "Pyricularia oryzae (Magnaporthe oryzae)",
            "keywords": [
                "blast",
                "spot",
                "spindle",
                "lesion",
                "brown",
                "eye",
                "neck rot"
            ],
            "symptoms": {
                "English": "Spindle-shaped, diamond-like lesions with brown borders and grey/ash-colored centers on leaves. Infection at panicle base causes 'neck blast' leading to lodging and grain sterility.",
                "Telugu": "ఆకులపై కంటి లేదా నూలుకండె ఆకారపు మచ్చలు ఏర్పడతాయి. మచ్చల అంచులు గోధుమ రంగులో, మధ్య భాగం బూడిద రంగులో ఉంటాయి. వెన్ను కుళ్ళిపోవడాన్ని మెడ విరుపు అంటారు.",
                "Hindi": "पत्तियों पर आंख या धुरी के आकार के भूरे किनारों और राख जैसे केंद्र वाले धब्बे बनते हैं। बाली के आधार पर संक्रमण से 'गर्दन तोड़' (नेक ब्लास्ट) रोग हो जाता है।"
            }
        },
        {
            "id": "rice_bph",
            "name": "Brown Plant Hopper (BPH)",
            "scientific_name": "Nilaparvata lugens",
            "keywords": [
                "hopper",
                "burn",
                "bph",
                "sucking",
                "dry patch",
                "base",
                "brown hopper"
            ],
            "symptoms": {
                "English": "Nymphs and adults congregate at the base of the plant above water level, sucking sap. Crops show circular yellowing patches that rapidly turn brown and dry, known as 'hopper burn'.",
                "Telugu": "పిల్ల పురుగులు, పెద్ద పురుగులు మొక్క మొదళ్ళ వద్ద ఉండి రసం పీల్చడం వల్ల పంట వలయాకారంలో ఎండిపోతుంది. దీనిని 'సుడి దోమ' లేదా 'హాప్పర్ బర్న్' అంటారు.",
                "Hindi": "कीट पौधों के आधार पर पानी के स्तर के ठीक ऊपर रस चूसते हैं, जिससे खेत में गोलाकार पैच सूख जाते हैं जिसे 'हॉपर बर्न' कहा जाता है।"
            }
        }
    ],
    "chilli": [
        {
            "id": "chilli_thrips",
            "name": "Chilli Thrips & Yellow Mites Complex",
            "scientific_name": "Scirtothrips dorsalis & Polyphagotarsonemus latus",
            "keywords": [
                "curl",
                "curling",
                "yellow",
                "thrip",
                "mite",
                "boat",
                "crinkled",
                "upward",
                "downward"
            ],
            "symptoms": {
                "English": "Leaves curl upwards into an inverted boat shape with brittle texture due to Thrips. Yellow mites cause downward leaf curling with bronzing, thickening, and elongation of petiole.",
                "Telugu": "తామర పురుగుల (త్రిప్స్) వల్ల ఆకులు పైకి దోనె ఆకారంలో ముడుచుకుంటాయి. నల్లి (మైట్స్) వల్ల ఆకులు కిందికి ముడుచుకుని, దళసరిగా మారి తిరగబడతాయి.",
                "Hindi": "थ्रिप्स के कारण पत्तियां नाव के आकार में ऊपर की ओर मुड़ जाती हैं। पीले माइट्स के कारण पत्तियां नीचे की ओर मुड़ती हैं और मोटी व तांबे जैसी हो जाती हैं।"
            }
        },
        {
            "id": "chilli_root_rot",
            "name": "Damping Off & Bacterial Wilt / Root Rot Complex",
            "scientific_name": "Pythium aphanidermatum & Ralstonia solanacearum",
            "keywords": [
                "root",
                "rot",
                "wilt",
                "damping",
                "collar",
                "drooping",
                "sudden death",
                "decay"
            ],
            "symptoms": {
                "English": "In roots: Water-soaked decaying tap root and brown discoloration. At collar: stem softening and seedling collapse. In mature plants: Sudden wilting during midday with leaves remaining green.",
                "Telugu": "వేర్లు కుళ్ళిపోయి నల్లబడటం, మొక్క మొదలు మెత్తబడి నల్లటి మచ్చలు రావడం, నీరు లేనట్లుగా పగటివేళ హఠాత్తుగా ఆకులు వాడిపోవడాన్ని 'వేరుకుళ్ళు' లేదా 'ఎండు తెగులు' అంటారు.",
                "Hindi": "जड़ों का सड़ना, भूरापन और पौधे का अचानक हरा ही मुरझा जाना (मुरझान या जड़ गलन)। कॉलर क्षेत्र में तना मुलायम होकर गल जाता है।"
            }
        },
        {
            "id": "chilli_anthracnose",
            "name": "Anthracnose & Fruit Rot (Die-back)",
            "scientific_name": "Colletotrichum capsici",
            "keywords": [
                "fruit",
                "die-back",
                "spot",
                "sunken",
                "black",
                "anthracnose",
                "rot",
                "drying twigs"
            ],
            "symptoms": {
                "English": "Circular, sunken dark brown spots with concentric rings of black acervuli on ripe fruits. Twigs dry from top downwards (Die-back), turning straw-colored with black dots.",
                "Telugu": "పండ్లపై గుండ్రటి నల్లని సొట్ట మచ్చలు, కొమ్మలు పై నుండి కిందికి ఎండిపోవడాన్ని కొమ్మ ఎండు లేదా 'కాయకుళ్ళు' తెగులు అంటారు.",
                "Hindi": "फलों पर काले धब्बे और फल सड़न। टहनियां ऊपर से नीचे की ओर सूखती हैं जिसे 'डाई-बैक' कहा जाता है।"
            }
        }
    ],
    "cotton": [
        {
            "id": "cotton_pink_bollworm",
            "name": "Pink Bollworm",
            "scientific_name": "Pectinophora gossypiella",
            "keywords": [
                "bollworm",
                "pink",
                "rosette",
                "flower",
                "boll",
                "larvae",
                "stunted boll"
            ],
            "symptoms": {
                "English": "Infested flowers fail to open normally, twisting into a characteristically deformed 'rosette flower'. Larvae bore into developing bolls, eating seeds and causing staining of white lint.",
                "Telugu": "గులాబీ రంగు కాయతొలుచు పురుగు వల్ల పూత విచ్చుకోకుండా 'ముడుచుకున్న రోసేట్ పువ్వులు' గా మారుతుంది. కాయలపై రంధ్రాలు చేసి దూదిని నల్లగా మారుస్తాయి.",
                "Hindi": "गुलाबी सुंडी के कारण फूल ठीक से नहीं खिलते और 'गुलाब जैसे मुड़े हुए' (रोसेट) फूल बनते हैं। सुंडी टिंडों में छेद कर बीजों को खाती है और रुई की गुणवत्ता खराब करती है।"
            }
        },
        {
            "id": "cotton_whitefly",
            "name": "Cotton Whitefly & Leaf Curl",
            "scientific_name": "Bemisia tabaci",
            "keywords": [
                "whitefly",
                "sucking",
                "soot",
                "honeydew",
                "white patch",
                "yellowing",
                "leaf curl"
            ],
            "symptoms": {
                "English": "Minute white flies on the underside of leaves. Nymphs excrete sticky honeydew causing black sooty mold growth on upper foliage, hindering photosynthesis. Leaves turn chlorotic.",
                "Telugu": "ఆకుల అడుగు భాగంలో తెల్లదోమ ఉండి రసం పీల్చడం, తేనె వంటి జిగురు పదార్ధాన్ని విసర్జించడం వల్ల ఆకులపై నల్లటి బూజు (మసి తెగులు) ఏర్పడుతుంది.",
                "Hindi": "पत्तियों की निचली सतह पर सफेद मक्खी रस चूसती है और चिपचिपा तरल छोड़ती है जिससे पत्तियों पर काली फफूंद (काली फफूंदी) जम जाती है।"
            }
        }
    ],
    "tomato": [
        {
            "id": "tomato_fruit_borer",
            "name": "Tomato Fruit Borer",
            "scientific_name": "Helicoverpa armigera",
            "keywords": [
                "borer",
                "fruit",
                "caterpillar",
                "hole",
                "rot",
                "dropping",
                "dark spots on fruit"
            ],
            "symptoms": {
                "English": "Circular bore holes in developing green and ripe fruits, with the caterpillar's body half thrust inside feeding on the internal pulp. Affected fruits rot and drop prematurely.",
                "Telugu": "కాయతొలుచు పురుగు కాయలపై గుండ్రటి రంధ్రాలు చేసి లోపలి గుజ్జును తింటుంది. పురుగు సగం బయటకు, సగం లోపలికి ఉంటుంది. కాయలు కుళ్ళి రాలిపోతాయి.",
                "Hindi": "टमाटर के फलों में गोल छेद हो जाते हैं और सूंडी अंदर का गूदा खाती है, जिससे फल सड़कर गिर जाते हैं।"
            }
        },
        {
            "id": "tomato_early_blight",
            "name": "Early Blight & Fruit Target Spot",
            "scientific_name": "Alternaria solani",
            "keywords": [
                "blight",
                "target",
                "concentric",
                "dark spot",
                "ring",
                "yellow halo",
                "leaf spot"
            ],
            "symptoms": {
                "English": "Brown to dark circular spots with distinct concentric rings (target board pattern) surrounded by a yellow halo on lower leaves. Dark leathery sunken spots at fruit stem-end.",
                "Telugu": "ఆకులపై లక్ష్యపు పలక (టార్గెట్ బోర్డు) మాదిరిగా గుండ్రటి వలయాలతో కూడిన ముదురు గోధుమ రంగు మచ్చలు ఏర్పడతాయి. ఆకులు ఎండి రాలిపోతాయి.",
                "Hindi": "पत्तियों पर 'टारगेट बोर्ड' जैसे संकेंद्रित छल्लों वाले गहरे भूरे धब्बे बनते हैं। फलों के डंठल के पास काले धंसे हुए धब्बे दिखाई देते हैं।"
            }
        }
    ],
    "maize": [
        {
            "id": "maize_fall_armyworm",
            "name": "Fall Armyworm (FAW)",
            "scientific_name": "Spodoptera frugiperda",
            "keywords": [
                "armyworm",
                "faw",
                "whorl",
                "frass",
                "ragged",
                "pinhole",
                "chewed"
            ],
            "symptoms": {
                "English": "Young larvae scrape leaf epidermis creating pinholes; mature larvae feed inside the central whorl leaving ragged, torn leaves with copious amounts of coarse sawdust-like frass.",
                "Telugu": "కత్తెర పురుగు ఆకులను విపరీతంగా తినివేయడం వల్ల ఆకులు చిరిగిపోయినట్లుగా మారతాయి. మొక్క సుడులలో (సుడిలో) చెక్కపొట్టు వంటి విసర్జితాలు స్పష్టంగా కనిపిస్తాయి.",
                "Hindi": "फॉल आर्मीवॉर्म पत्तियों को खुरचता है और पौधों के केंद्रीय भंवर (व्होर्ल) में रहकर भारी मात्रा में लकड़ी के बुरादे जैसा मल छोड़ता है, जिससे पत्तियां छलनी हो जाती हैं।"
            }
        }
    ],
    "groundnut": [
        {
            "id": "groundnut_tikka",
            "name": "Tikka Leaf Spot & Rust Complex",
            "scientific_name": "Cercospora arachidicola & Puccinia arachidis",
            "keywords": [
                "tikka",
                "spot",
                "halo",
                "rust",
                "defoliation",
                "brown spot",
                "orange pustule"
            ],
            "symptoms": {
                "English": "Early leaf spot produces circular brown spots with prominent yellow halos. Late leaf spot produces dark black spots on leaf underside. Rust causes orange-brown pustules, leading to severe leaf fall.",
                "Telugu": "ఆకులపై గుండ్రటి మచ్చలు ఏర్పడి వాటి చుట్టూ పసుపు రంగు వలయం ఏర్పడుతుంది (తిక్కా ఆకుమచ్చ తెగులు). ఆకుల అడుగున నారింజ రంగు కురుపుల వంటి తుప్పు మచ్చలు ఏర్పడతాయి.",
                "Hindi": "टिक्का रोग में पत्तियों पर पीले छल्ले वाले भूरे-काले धब्बे बनते हैं। गेरूई (रस्ट) में पत्तियों की निचली सतह पर नारंगी-भूरे रंग के दानेदार उभार बनते हैं।"
            }
        },
        {
            "id": "groundnut_stem_rot",
            "name": "Stem Rot / Collar Rot (Sclerotium)",
            "scientific_name": "Sclerotium rolfsii",
            "keywords": [
                "stem rot",
                "collar rot",
                "white mycelium",
                "sclerotia",
                "wilting in patches",
                "rot"
            ],
            "symptoms": {
                "English": "White fan-like fungal mycelium covers the stem near the soil surface (collar region). Mustard seed-like brown sclerotia appear. Stems soften, rot, and whole branches wilt.",
                "Telugu": "మొక్క మొదలు వద్ద భూమి ఉపరితలంపై తెల్లని బూజు (శిలీంధ్రం) వ్యాపించి ఆవగింజల వంటి గోధుమ రంగు గుళికలు ఏర్పడతాయి. మొదలు కుళ్ళి మొక్కలు ఎండిపోతాయి (కాండం కుళ్ళు).",
                "Hindi": "जमीन की सतह के पास तने पर सफेद फफूंद का जाल और सरसों के दाने जैसे भूरे रंग के स्क्लेरोशिया बनते हैं। तना गल जाता है और पौधा सूख जाता है।"
            }
        }
    ]
}

# ------------------------------------------------------------------------------
class AgronomyService:

    # --------------------------------------------------------------------------
    # 1. PEST & DISEASE DIAGNOSIS
    # --------------------------------------------------------------------------
    @staticmethod
    async def diagnose_pest_disease(
        crop: str,
        affected_part: str = "Leaves",
        symptoms: str = "",
        variety: Optional[str] = None,
        growth_stage: Optional[str] = None,
        location: Optional[str] = None,
        language: str = "English",
        db: Optional[AsyncSession] = None,
    ) -> Dict[str, Any]:
        """Return a possible rule match only when specific symptoms support it."""
        lang = (language or "English").lower()
        messages = {
            "english": "There is not enough symptom evidence to identify a pest. Describe visible changes, the plant part and when they started.",
            "hindi": "कीट पहचानने के लिए जानकारी पर्याप्त नहीं है। पौधे में बदलाव, प्रभावित भाग और समय बताएं।",
            "telugu": "పురుగును గుర్తించడానికి తగిన లక్షణాలు లేవు. మొక్కలో మార్పులు, భాగం, అవి ఎప్పుడు మొదలయ్యాయో చెప్పండి.",
        }
        insufficient = {
            "status": "insufficient_evidence", "identified_pest_or_disease": None,
            "crop": crop, "symptoms": messages.get(lang, messages["english"]),
            "integrated_pest_management": [], "source": None,
        }
        words = set(re.findall(r"[a-z]+", (crop or "").lower()))
        aliases = {"paddy": "rice", "pepper": "chilli", "corn": "maize", "peanut": "groundnut"}
        crop_keys = {aliases.get(word, word) for word in words} & PEST_DISEASE_DB.keys()
        description = (symptoms or "").lower().strip()
        if len(crop_keys) != 1 or not description:
            return insufficient
        # A negated or uncertain symptom needs clarification before matching.
        if re.search(r"\b(no|not|without|none|never|absent|healthy|unsure|free of|no longer|don.t|doesn.t|isn.t|aren.t)\b|नहीं|स्वस्थ|లేదు|లేవు|ఆరోగ్యం", description):
            return insufficient
        generic = {"stem", "fruit", "root", "flower", "boll", "base", "heart", "dead",
                   "yellow", "black", "brown", "pink", "eye", "boat", "upward", "downward"}
        matches = []
        for candidate in PEST_DISEASE_DB[crop_keys.pop()]:
            evidence = {term for term in candidate["keywords"] if term not in generic and
                        re.search(r"\b" + re.escape(term) + r"(?:s|es|ing|ed)?\b", description)}
            if candidate["id"] == "rice_stem_borer" and "dead heart" in description:
                evidence.add("dead heart")
            if evidence:
                matches.append((len(evidence), candidate))
        if not matches:
            return insufficient
        matches.sort(key=lambda item: item[0], reverse=True)
        if len(matches) > 1 and matches[0][0] == matches[1][0]:
            return insufficient
        candidate = matches[0][1]
        return {
            "status": "possible_match", "crop": crop, "affected_plant_part": affected_part,
            "identified_pest_or_disease": candidate["name"], "scientific_name": candidate["scientific_name"],
            "symptoms": candidate["symptoms"].get(lang.title(), candidate["symptoms"]["English"]),
            "source": "Project symptom reference", "integrated_pest_management": [],
        }

    # --------------------------------------------------------------------------
    # 2. DYNAMIC FERTILIZER CALCULATION (NON-DOUBLE COUNTING)
    # --------------------------------------------------------------------------
    @staticmethod
    def calculate_fertilizer_plan(
        crop: str,
        growth_stage: str = "Basal / Sowing",
        soil_type: str = "Clay loam",
        soil_ph: Optional[float] = 6.8,
        soil_test_npk: Optional[Dict[str, Any]] = None,
        cultivation_area: float = 1.0,
        area_unit: str = "acre",
        farm_location: str = "Telangana",
        variety: Optional[str] = None,
        irrigation_method: Optional[str] = "Surface / Furrow",
        previous_fertilizer: Optional[str] = None,
        nutrient_targets: Optional[Dict[str, float]] = None,
        language: str = "English",
    ) -> Dict[str, Any]:
        """Convert illustrative nutrient targets to product mass for a selected area."""
        # Area normalization
        area_val = float(cultivation_area)
        if not math.isfinite(area_val) or area_val <= 0:
            raise ValueError("Area must be finite and positive.")
        is_hectare = "hec" in (area_unit or "acre").lower()
        # 1 Hectare = 2.471 Acres -> conversion factor to Hectares
        area_in_ha = area_val if is_hectare else area_val * 0.4047

        # Legacy demo callers omit targets. The form sends its displayed example values.
        targets = {"n": 120, "p": 60, "k": 40} if nutrient_targets is None else nutrient_targets
        if not isinstance(targets, dict) or not {"n", "p", "k"} <= targets.keys():
            raise ValueError("Provide all three nutrient targets.")
        values = [float(targets.get(key, 0)) for key in ("n", "p", "k")]
        if not all(math.isfinite(value) and value >= 0 for value in values):
            raise ValueError("Targets must be finite non-negative numbers.")
        base_n, base_p, base_k = values

        # Total nutrients required for the specified area
        req_n = round(base_n * area_in_ha, 1)
        req_p = round(base_p * area_in_ha, 1)
        req_k = round(base_k * area_in_ha, 1)

        # ----------------------------------------------------------------------
        # SCIENTIFIC FERTILIZER CONVERSION (AVOIDING DOUBLE-COUNTING N IN DAP)
        # ----------------------------------------------------------------------
        # 1. Supply Phosphorus through DAP (Di-Ammonium Phosphate contains 46% P2O5 and 18% N)
        dap_kg = round(req_p / 0.46, 1) if req_p > 0 else 0.0

        # 2. Calculate Nitrogen already supplied through DAP
        n_supplied_by_dap = round(dap_kg * 0.18, 1)

        # 3. Supply remaining Nitrogen through Urea (46% N)
        remaining_n = max(0.0, req_n - n_supplied_by_dap)
        urea_kg = round(remaining_n / 0.46, 1)

        # 4. Supply Potassium through MOP (Muriate of Potash contains 60% K2O)
        mop_kg = round(req_k / 0.60, 1) if req_k > 0 else 0.0

        # Standard commercial bag weights (Urea: 45 kg, DAP: 50 kg, MOP: 50 kg)
        urea_bags = round(urea_kg / 45.0, 1)
        dap_bags = round(dap_kg / 50.0, 1)
        mop_bags = round(mop_kg / 50.0, 1)

        # Build Stage-Wise Split Application Timeline
        schedule_items = []

        # The last example allocation receives the rounding remainder.
        for index, label in enumerate(("First allocation", "Second allocation", "Remaining allocation")):
            first_urea = round(urea_kg / 3, 1)
            urea = first_urea if index < 2 else round(urea_kg - 2 * first_urea, 1)
            first_mop = round(mop_kg / 2, 1)
            mop = (first_mop, 0, round(mop_kg - first_mop, 1))[index]
            amounts = [(dap_kg if index == 0 else 0, "DAP"), (mop, "MOP"), (urea, "Urea")]
            schedule_items.append({"timing": label, "fertilizer": " + ".join(f"{v} kg {name}" for v, name in amounts if v) or "0 kg"})
        unit_label = "hectare" if is_hectare else "acre"
        return {
            "crop": crop,
            "growth_stage": growth_stage,
            "soil_type": soil_type,
            "soil_ph": soil_ph,
            "cultivation_area": f"{area_val} {unit_label}s",
            "test_data_status": "Illustrative calculation",
            "source_mode": "input_calculation",
            "target_origin": "example defaults" if nutrient_targets is None else "form inputs",
            "nutrient_recommendation": {
                "Nitrogen (N)": f"{req_n} kg",
                "Phosphorus (P2O5)": f"{req_p} kg",
                "Potassium (K2O)": f"{req_k} kg",
            },
            "fertilizer_quantity_per_acre": {
                "Urea (46% N)": f"{urea_kg} kg ({urea_bags} bags)",
                "DAP (18-46-0)": f"{dap_kg} kg ({dap_bags} bags)",
                "MOP (60% K2O)": f"{mop_kg} kg ({mop_bags} bags)",
            },
            "application_schedule": schedule_items,
            "organic_supplements": "",
            "soil_improvement_suggestions": "",
            "safety_precautions": "",
            "source": "Project example targets" if nutrient_targets is None else "Nutrient targets entered in the calculator",
            "language": language,
        }

    # --------------------------------------------------------------------------
    # 3. DYNAMIC IRRIGATION SCHEDULING
    # --------------------------------------------------------------------------
    @staticmethod
    def calculate_irrigation_schedule(
        crop: str,
        growth_stage: Optional[str] = "Vegetative",
        soil_type: str = "Loamy",
        soil_moisture: Optional[str] = "Normal",
        farm_location: str = "Telangana",
        cultivation_area: float = 1.0,
        irrigation_method: str = "Drip Irrigation",
        weather_condition: Optional[str] = "Partly Cloudy",
        rainfall_info: Optional[str] = "0 mm recent rainfall",
        water_depth_mm: float = 1.0,
        language: str = "English",
    ) -> Dict[str, Any]:
        """Convert the selected water depth and area to equivalent volume."""
        area = float(cultivation_area)
        depth = float(water_depth_mm)
        if not all(math.isfinite(v) and v >= 0 for v in (area, depth)):
            raise ValueError("Water depth and area must be finite non-negative numbers.")
        volume = round(area * 4046.8564224 * depth)
        return {
            "crop": crop, "growth_stage": growth_stage, "irrigation_method": irrigation_method,
            "soil_type": soil_type, "cultivation_area": f"{area} acres",
            "daily_water_need": f"{volume:,} litres at {depth:g} mm over {area:g} acres",
            "recommended_interval": "No interval calculated", "critical_moisture_stages": [],
            "water_saving_tips": [], "source": "Area × water depth", "language": language,
        }
