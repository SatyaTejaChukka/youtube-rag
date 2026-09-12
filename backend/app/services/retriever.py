import re
from typing import Any
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.db_models import Chunk, Video
from app.services.vector_store import query_chunks
from app.services.chunker import format_timestamp
from app.services.metadata_store import _display_video_id


_flashrank_ranker = None


def get_flashrank_ranker():
    global _flashrank_ranker
    if _flashrank_ranker is None:
        from flashrank import Ranker
        print("[INFO] Initializing FlashRank Ranker...")
        # ms-marco-TinyBERT-L-2-v2 is ultra-lightweight (3.2MB) and runs ultra fast on CPU
        _flashrank_ranker = Ranker(model_name="ms-marco-TinyBERT-L-2-v2")
    return _flashrank_ranker


def clean_fts_query(query: str) -> str:
    # Extract alphanumeric words to prevent syntax errors in FTS5 MATCH
    words = re.findall(r"\w+", query)
    if not words:
        return ""
    # Join with OR for broad recall (RRF will prioritize documents matching more words)
    return " OR ".join(words)


async def retrieve_chunks(
    query_text: str,
    query_embedding: list[float],
    source_id: str,
    db: AsyncSession | None,
    reranker_type: str = "none",
    top_k: int = 8,
) -> list[dict]:
    # 1. Vector Coarse Search (retrieve child chunk candidates)
    vector_chunks = await query_chunks(query_embedding, source_id, top_k=top_k * 3)

    # 2. SQLite FTS5 Keyword Coarse Search (retrieve matching child chunk candidates)
    keyword_chunks = []
    cleaned_query = clean_fts_query(query_text)
    if db is not None and cleaned_query:
        try:
            fts_stmt = text("""
                SELECT chunk_id FROM chunk_fts 
                WHERE chunk_fts MATCH :match_query AND source_id = :source_id 
                ORDER BY rank 
                LIMIT :limit
            """)
            result = await db.execute(fts_stmt, {
                "match_query": cleaned_query,
                "source_id": source_id,
                "limit": top_k * 3
            })
            matching_ids = [row[0] for row in result.fetchall()]
            if matching_ids:
                db_res = await db.execute(select(Chunk).where(Chunk.id.in_(matching_ids)))
                db_rows = {row.id: row for row in db_res.scalars().all()}
                keyword_chunks = [db_rows[cid] for cid in matching_ids if cid in db_rows]
        except Exception as fts_err:
            print(f"[WARN] SQLite FTS5 keyword search failed: {fts_err}")

    # 3. Reciprocal Rank Fusion (RRF) to merge rankings
    rrf_scores = {}
    chunk_by_id = {}
    K = 60  # RRF constant

    for rank, v_chunk in enumerate(vector_chunks, start=1):
        cid = v_chunk["id"]
        chunk_by_id[cid] = v_chunk
        rrf_scores[cid] = rrf_scores.get(cid, 0.0) + (1.0 / (K + rank))

    for rank, k_row in enumerate(keyword_chunks, start=1):
        cid = k_row.id
        if cid not in chunk_by_id:
            chunk_by_id[cid] = {
                "id": cid,
                "text": k_row.text,
                "metadata": {
                    "video_id": _display_video_id(source_id, k_row.video_id),
                    "source_id": k_row.source_id,
                    "chunk_index": k_row.chunk_index,
                    "start_seconds": k_row.start_seconds,
                    "end_seconds": k_row.end_seconds,
                    "youtube_url": k_row.youtube_url,
                    "video_title": "",
                    "thumbnail_url": "",
                    "published_at": "",
                }
            }
        rrf_scores[cid] = rrf_scores.get(cid, 0.0) + (1.0 / (K + rank))

    # Take top candidates for expansion
    top_candidate_ids = [cid for cid, _ in sorted(rrf_scores.items(), key=lambda x: x[1], reverse=True)[:top_k * 3]]

    # 4. Parent Chunk Lookup (expand child candidates to parent context windows)
    final_candidates = []
    if db is not None and top_candidate_ids:
        db_res = await db.execute(select(Chunk).where(Chunk.id.in_(top_candidate_ids)))
        db_map = {row.id: row for row in db_res.scalars().all()}
        
        # Fetch parent video titles/thumbnails to populate metadata (especially for keyword search hits)
        video_ids_to_fetch = {row.video_id for row in db_map.values()}
        videos_res = await db.execute(select(Video).where(Video.id.in_(video_ids_to_fetch)))
        videos_map = {row.id: row for row in videos_res.scalars().all()}

        for cid in top_candidate_ids:
            db_row = db_map.get(cid)
            if not db_row:
                continue

            parent_text = db_row.parent_text or db_row.text
            p_start = db_row.parent_start_seconds if db_row.parent_start_seconds is not None else db_row.start_seconds
            p_end = db_row.parent_end_seconds if db_row.parent_end_seconds is not None else db_row.end_seconds

            orig_chunk = chunk_by_id[cid]
            meta = orig_chunk.get("metadata", {})

            # Update with parent bounds
            meta["start_seconds"] = p_start
            meta["end_seconds"] = p_end
            meta["timestamp_label"] = format_timestamp(p_start)
            meta["youtube_url"] = f"https://www.youtube.com/watch?v={meta['video_id']}&t={int(p_start)}s"

            # Fill video details
            video_row = videos_map.get(db_row.video_id)
            if video_row:
                meta["video_title"] = video_row.title
                meta["thumbnail_url"] = video_row.thumbnail_url
                meta["published_at"] = video_row.published_at

            final_candidates.append({
                "id": cid,
                "text": parent_text,
                "metadata": meta
            })
    else:
        # Fallback if DB is not available (e.g. mock test)
        for cid in top_candidate_ids:
            final_candidates.append(chunk_by_id[cid])

    # 5. Deduplicate overlapping parent context windows
    deduplicated_candidates = []
    seen = []
    for chunk in final_candidates:
        meta = chunk["metadata"]
        video_id = meta["video_id"]
        start_seconds = float(meta["start_seconds"])

        # Prevent context overlapping by keeping chunks that are at least 60 seconds apart
        too_close = any(
            seen_video_id == video_id and abs(seen_start - start_seconds) < 60
            for seen_video_id, seen_start in seen
        )
        if too_close:
            continue

        deduplicated_candidates.append(chunk)
        seen.append((video_id, start_seconds))

    # 6. Stage-2 Re-ranking
    if reranker_type == "flashrank" and deduplicated_candidates:
        try:
            ranker = get_flashrank_ranker()
            from flashrank import RerankRequest

            passages = [
                {"id": idx, "text": chunk["text"], "meta": chunk}
                for idx, chunk in enumerate(deduplicated_candidates)
            ]
            rerank_request = RerankRequest(query=query_text, passages=passages)
            results = ranker.rerank(rerank_request)

            reranked = [item["meta"] for item in results[:top_k]]
            return reranked
        except Exception as rerank_err:
            print(f"[WARN] FlashRank reranking failed, falling back to RRF: {rerank_err}")

    # Default fallback: return top_k candidates directly
    return deduplicated_candidates[:top_k]
