from typing import List, Dict, Any
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.models.document import Document, DocumentChunk
from app.services.embeddings import EmbeddingService
from app.services.vector_store import vector_store
from app.core.logging import logger

SAMPLE_DOCUMENTS = [
    {
        "document_name": "Rice_Cultivation_Manual.pdf",
        "chunks": [
            {
                "page_number": 12,
                "text": "Paddy fertilizer planning starts with a soil test. Urea, DAP and MOP supply different nutrients. Record the rice variety and field area when asking an adviser for a nutrient plan."
            },
            {
                "page_number": 15,
                "text": "Paddy yellow stem borer symptoms include dead hearts in vegetative plants and white ears near panicle development. Record where the damage appears and ask a local expert to confirm the cause."
            },
            {
                "page_number": 19,
                "text": "Rice leaf folder larvae fold leaves lengthwise. Look for the folded leaf and pale streaks and record how many plants show them."
            }
        ]
    },
    {
        "document_name": "Soil_Health_Guide.pdf",
        "chunks": [
            {
                "page_number": 3,
                "text": "Soil pH is a measure of acidity or alkalinity. To check the soil pH for maize, use a soil test and keep the sample location and laboratory result together."
            },
            {
                "page_number": 8,
                "text": "Soil organic carbon can be tracked using repeated tests from the same field. Record the sampling date and location."
            }
        ]
    },
    {
        "document_name": "Pest_Management.pdf",
        "chunks": [
            {
                "page_number": 5,
                "text": "Integrated pest management starts with field monitoring and identification. Keep observations of the crop stage, symptoms and beneficial insects."
            },
            {
                "page_number": 14,
                "text": "Tomato leaf spots can have several causes. Photograph the upper and lower leaves and note whether the spots spread after rain before requesting an assessment."
            }
        ]
    },
    {
        "document_name": "Government_Schemes.pdf",
        "chunks": [
            {
                "page_number": 2,
                "text": "PM-KISAN is an income support scheme. For current benefits, eligibility and application status, consult the official PM-KISAN portal at pmkisan.gov.in."
            },
            {
                "page_number": 4,
                "text": "PMFBY is a crop insurance scheme. Check current enrolment details on the official PMFBY portal."
            }
        ]
    },
    {
        "document_name": "Irrigation_Scheduling.pdf",
        "chunks": [
            {
                "page_number": 7,
                "text": "Alternate wetting and drying (AWD) in paddy uses field water observations between irrigations. A water tube can help record the water level."
            },
            {
                "page_number": 11,
                "text": "A drip irrigation system uses emitters to deliver water near the plants. Inspect the emitters and record differences in flow across a row."
            }
        ]
    },
    {
        "document_name": "Cotton_Production_Technology.pdf",
        "chunks": [
            {
                "page_number": 8,
                "text": "A cotton planting record can include variety, soil type, sowing date and measured row spacing."
            },
            {
                "page_number": 21,
                "text": "Cotton pink bollworm observations include rosette flowers and damage inside bolls. Record the crop stage and the distribution of damaged plants."
            }
        ]
    },
    {
        "document_name": "Maize_Crop_Production_Guide.pdf",
        "chunks": [
            {
                "page_number": 12,
                "text": "Record maize planting dates, soil tests and field area before developing a fertilizer schedule."
            },
            {
                "page_number": 18,
                "text": "Maize fall armyworm observations include ragged whorl leaves and frass. Inspect more than one plant and note the pattern of damage."
            }
        ]
    },
    {
        "document_name": "Chilli_Crop_Management.pdf",
        "chunks": [
            {
                "page_number": 14,
                "text": "Chilli leaf curling can be associated with thrips, mites or other causes. Notes about the direction of curling and which leaves are affected help an expert assess a plant."
            },
            {
                "page_number": 26,
                "text": "Chilli anthracnose can cause sunken fruit lesions. Record which fruit and branches are affected and consult an agricultural extension specialist."
            }
        ]
    },
    {
        "document_name": "Groundnut_Package_of_Practices.pdf",
        "chunks": [
            {
                "page_number": 9,
                "text": "A groundnut crop record can include calcium measurements from a soil test and the stage of pod development."
            },
            {
                "page_number": 16,
                "text": "Groundnut leaf spot can appear as brown spots on leaves. Record the colour, shape and age of affected leaves."
            }
        ]
    },
    {
        "document_name": "Redgram_Pigeonpea_Manual.pdf",
        "chunks": [
            {
                "page_number": 6,
                "text": "Pigeonpea is also called red gram or arhar. Record the variety, soil conditions and sowing date when planning the crop."
            },
            {
                "page_number": 18,
                "text": "Pigeonpea pod borer may damage flowers and pods. Note the location of feeding damage and whether larvae are visible."
            }
        ]
    },
    {
        "document_name": "Wheat_Cultivation_Practices.pdf",
        "chunks": [
            {
                "page_number": 10,
                "text": "A wheat irrigation diary can record crop stage, rainfall and measured soil moisture."
            },
            {
                "page_number": 22,
                "text": "Yellow rust in wheat can produce stripes of yellow pustules along leaves. Record and photograph suspected symptoms for identification."
            }
        ]
    },
    {
        "document_name": "Soybean_Production_Guide.pdf",
        "chunks": [
            {
                "page_number": 7,
                "text": "Soybean fields can use a broad bed and furrow layout for drainage. Record wet patches and competing weeds during field walks."
            },
            {
                "page_number": 15,
                "text": "Soybean girdle beetle injury can include ring-like marks on the stem and wilting above the marks."
            }
        ]
    },
    {
        "document_name": "Sugarcane_Cultivation_Standard.pdf",
        "chunks": [
            {
                "page_number": 12,
                "text": "Sugarcane planting records include the variety, planting date and the condition of planting material."
            },
            {
                "page_number": 28,
                "text": "Sugarcane early shoot borer injury can resemble a drying central shoot. Check multiple plants before drawing a conclusion."
            }
        ]
    },
    {
        "document_name": "Horticulture_Mango_Orchard_Care.pdf",
        "chunks": [
            {
                "page_number": 15,
                "text": "Mango orchard observations around flowering include blossom drop, sap-feeding insects and powder-like patches. A mango observation record does not establish a cause for another crop."
            }
        ]
    },
    {
        "document_name": "Organic_Farming_Biofertilizers.pdf",
        "chunks": [
            {
                "page_number": 5,
                "text": "Organic farming records can track compost origin, crop rotation, soil condition and organic matter over time."
            }
        ]
    },
    {
        "document_name": "Post_Harvest_Storage_Management.pdf",
        "chunks": [
            {
                "page_number": 8,
                "text": "The two airtight bags named in this grain storage example are PICS bags and SuperGrain bags. They are types of hermetic bags for storing grain after harvest."
            }
        ]
    },
    {
        "document_name": "Weed_Management_Guide.pdf",
        "chunks": [
            {
                "page_number": 11,
                "text": "Integrated weed management combines observation, crop rotation, mulching and appropriate cultivation. Identify the weeds before selecting a control method."
            }
        ]
    },
    {
        "document_name": "Precision_Farming_IoT_Sensors.pdf",
        "chunks": [
            {
                "page_number": 4,
                "text": "Soil moisture sensors take readings from a defined location and depth. Recording both helps interpret changes between measurements."
            }
        ]
    }
]


async def seed_verified_agricultural_documents(session: AsyncSession) -> int:
    """
    Seeds project example passages and their embeddings
    for any documents not yet in the database.
    """
    try:
        total_seeded = 0

        for doc_data in SAMPLE_DOCUMENTS:
            seed_path = f"system_docs/{doc_data['document_name']}"
            doc = await session.scalar(select(Document).where(
                Document.file_path == seed_path, Document.uploaded_by.is_(None)))
            if doc and (doc.meta_info or {}).get("sample_version") == 3:
                continue
            if doc is None:
                doc = Document(document_name=doc_data["document_name"], file_path=seed_path,
                               file_type="application/pdf", is_public=True, processing_status="completed")
                session.add(doc)
                await session.flush()
            doc.meta_info = {"sample_version": 3, "source": "Project sample passages",
                             "total_chunks": len(doc_data["chunks"])}
            existing = {chunk.chunk_index: chunk for chunk in (await session.scalars(
                select(DocumentChunk).where(DocumentChunk.document_id == doc.id))).all()}

            vector_items = []
            for idx, c in enumerate(doc_data["chunks"]):
                vec = EmbeddingService.embed_text(c["text"])
                point_id = f"seed-doc{doc.id}-c{idx}"

                vector_items.append({
                    "point_id": point_id,
                    "vector": vec,
                    "payload": {
                        "document_id": doc.id,
                        "document_name": doc.document_name,
                        "page_number": c["page_number"],
                        "chunk_index": idx,
                        "chunk_text": c["text"],
                        "is_public": True,
                    },
                })

                chunk = existing.pop(idx, None)
                if chunk is None:
                    chunk = DocumentChunk(document_id=doc.id, chunk_index=idx)
                    session.add(chunk)
                chunk.chunk_text = c["text"]
                chunk.page_number = c["page_number"]
                chunk.vector_reference = point_id
                chunk.embedding = vec
                chunk.meta_info = {"page": c["page_number"]}
            for obsolete in existing.values():
                await session.delete(obsolete)

            # Store in vector store
            vector_store.upsert_chunks(vector_items)
            total_seeded += 1

        if total_seeded > 0:
            await session.commit()
            logger.info(f"Successfully seeded {total_seeded} sample documents into DB and vector store.")
        return total_seeded

    except Exception as e:
        logger.error(f"Error seeding verified documents: {e}", exc_info=True)
        await session.rollback()
        return 0
