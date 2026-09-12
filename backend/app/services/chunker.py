import tiktoken

from app.config import settings


tokenizer = tiktoken.get_encoding("cl100k_base")


def count_tokens(text: str) -> int:
    return len(tokenizer.encode(text))


def format_timestamp(seconds: float) -> str:
    seconds = int(seconds)
    hours = seconds // 3600
    minutes = (seconds % 3600) // 60
    remaining_seconds = seconds % 60
    if hours > 0:
        return f"{hours}:{minutes:02d}:{remaining_seconds:02d}"
    return f"{minutes}:{remaining_seconds:02d}"


def chunk_transcript(
    segments: list[dict],
    video_id: str,
    source_id: str,
    video_meta: dict,
    chunk_size: int | None = None,
    overlap_tokens: int | None = None,
) -> list[dict]:
    chunk_size = chunk_size or settings.chunk_size_tokens
    overlap_tokens = overlap_tokens or settings.chunk_overlap_tokens
    parent_size_tokens = settings.parent_chunk_size

    # Clean up segments
    cleaned_segments = []
    for segment in segments:
        text = str(segment.get("text", "")).strip().replace("\n", " ")
        if not text:
            continue
        cleaned_segments.append({
            "text": text,
            "start": float(segment.get("start", 0)),
            "duration": float(segment.get("duration", 0)),
        })

    if not cleaned_segments:
        return []

    # Precompute tokens per segment for speed
    segment_tokens = [count_tokens(s["text"]) for s in cleaned_segments]

    chunks = []
    chunk_index = 0
    
    start_idx = 0
    while start_idx < len(cleaned_segments):
        # Accumulate segments for child chunk
        end_idx = start_idx
        child_tokens = segment_tokens[start_idx]
        
        while end_idx + 1 < len(cleaned_segments) and child_tokens + segment_tokens[end_idx + 1] <= chunk_size:
            end_idx += 1
            child_tokens += segment_tokens[end_idx]
            
        # Build parent context by expanding boundaries
        parent_indices = list(range(start_idx, end_idx + 1))
        parent_tokens = child_tokens
        
        left = start_idx - 1
        right = end_idx + 1
        
        while parent_tokens < parent_size_tokens and (left >= 0 or right < len(cleaned_segments)):
            if left >= 0:
                l_tokens = segment_tokens[left]
                if parent_tokens + l_tokens <= parent_size_tokens * 1.15:
                    parent_indices.insert(0, left)
                    parent_tokens += l_tokens
                left -= 1
            if right < len(cleaned_segments) and parent_tokens < parent_size_tokens:
                r_tokens = segment_tokens[right]
                if parent_tokens + r_tokens <= parent_size_tokens * 1.15:
                    parent_indices.append(right)
                    parent_tokens += r_tokens
                right += 1
                
            if left < 0 and right >= len(cleaned_segments):
                break
                
        # Generate texts
        child_text = " ".join(cleaned_segments[i]["text"] for i in range(start_idx, end_idx + 1))
        parent_text = " ".join(cleaned_segments[i]["text"] for i in parent_indices)
        
        start_seconds = cleaned_segments[start_idx]["start"]
        end_seconds = cleaned_segments[end_idx]["start"] + cleaned_segments[end_idx].get("duration", 0)
        
        parent_start = cleaned_segments[parent_indices[0]]["start"]
        parent_end = cleaned_segments[parent_indices[-1]]["start"] + cleaned_segments[parent_indices[-1]].get("duration", 0)
        
        youtube_url = f"https://www.youtube.com/watch?v={video_id}&t={int(start_seconds)}s"
        chunk_id = f"{source_id}_{video_id}_{chunk_index:04d}"
        
        chunks.append({
            "id": chunk_id,
            "video_id": video_id,
            "source_id": source_id,
            "chunk_index": chunk_index,
            "text": child_text,
            "start_seconds": start_seconds,
            "end_seconds": end_seconds,
            "timestamp_label": format_timestamp(start_seconds),
            "youtube_url": youtube_url,
            "video_title": video_meta.get("title", ""),
            "thumbnail_url": video_meta.get("thumbnail_url", ""),
            "published_at": video_meta.get("published_at", ""),
            
            # Parent context
            "parent_text": parent_text,
            "parent_start_seconds": parent_start,
            "parent_end_seconds": parent_end,
        })
        chunk_index += 1
        
        # Advance with overlap
        next_start = end_idx + 1
        if next_start >= len(cleaned_segments):
            break
            
        overlap_accum = 0
        back_idx = end_idx
        while back_idx >= start_idx and overlap_accum + segment_tokens[back_idx] <= overlap_tokens:
            overlap_accum += segment_tokens[back_idx]
            next_start = back_idx
            back_idx -= 1
            
        if next_start <= start_idx:
            start_idx = start_idx + 1
        else:
            start_idx = next_start
            
    return chunks
