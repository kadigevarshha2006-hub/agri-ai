import hashlib
import re
from typing import List, Optional, Any
import numpy as np
from app.core.config import settings
from app.core.logging import logger

_model_instance: Optional[Any] = None
MODEL_NAME = "all-MiniLM-L6-v2"
EMBEDDING_DIM = 384
_TOKEN_RE = re.compile(r"[a-z0-9\u0900-\u097f\u0c00-\u0c7f]+")


def _lightweight_embed(text: str) -> List[float]:
    """Deterministic 384-dim L2-normalized hashed n-gram embedding for low-memory hosts."""
    if not text or not text.strip():
        return [0.0] * EMBEDDING_DIM

    vec = np.zeros(EMBEDDING_DIM, dtype=np.float32)
    tokens = _TOKEN_RE.findall(text.lower())
    features: List[tuple[str, float]] = []

    for tok in tokens:
        features.append((f"w:{tok}", 2.0))
        if len(tok) >= 3:
            for i in range(len(tok) - 2):
                features.append((f"c3:{tok[i:i+3]}", 0.6))
    for i in range(len(tokens) - 1):
        features.append((f"b:{tokens[i]}_{tokens[i+1]}", 1.5))

    if not features:
        features.append((f"raw:{text.lower()}", 1.0))

    for feat, weight in features:
        digest = hashlib.blake2b(feat.encode("utf-8"), digest_size=8).digest()
        idx = int.from_bytes(digest[:4], "little") % EMBEDDING_DIM
        sign = 1.0 if (digest[4] & 1) == 0 else -1.0
        vec[idx] += sign * weight

    norm = float(np.linalg.norm(vec))
    if norm > 0:
        vec /= norm
    return vec.tolist()


def get_embedding_model():
    """Lazy loader for the Sentence Transformers model when heavyweight embeddings are enabled."""
    global _model_instance
    if settings.LIGHTWEIGHT_EMBEDDINGS:
        return None
    if _model_instance is None:
        try:
            from sentence_transformers import SentenceTransformer
        except ImportError:
            logger.warning("sentence-transformers not installed; using lightweight embeddings.")
            return None
        logger.info(f"Loading SentenceTransformer model: {MODEL_NAME}...")
        try:
            import torch
            torch.set_num_threads(1)
            if hasattr(torch, "set_num_interop_threads"):
                torch.set_num_interop_threads(1)
        except Exception:
            pass
        _model_instance = SentenceTransformer(MODEL_NAME)
        logger.info("SentenceTransformer model loaded successfully.")
    return _model_instance


class EmbeddingService:
    @staticmethod
    def embed_text(text: str) -> List[float]:
        """Generates a 384-dimensional normalized embedding for a single string."""
        if not text:
            return [0.0] * EMBEDDING_DIM
        model = get_embedding_model()
        if model is None:
            return _lightweight_embed(text)
        vec = model.encode(text, normalize_embeddings=True)
        return vec.tolist() if hasattr(vec, "tolist") else list(vec)

    @staticmethod
    def embed_batch(texts: List[str]) -> List[List[float]]:
        """Generates normalized embeddings for a batch of strings."""
        if not texts:
            return []
        model = get_embedding_model()
        if model is None:
            return [_lightweight_embed(t) for t in texts]
        vecs = model.encode(texts, normalize_embeddings=True, batch_size=32)
        return vecs.tolist() if hasattr(vecs, "tolist") else [list(v) for v in vecs]
