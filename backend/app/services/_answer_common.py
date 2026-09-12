from app.models.api_models import SourceReference


NOT_FOUND_ANSWER = "I couldn't find relevant information about this in the indexed videos."

SYSTEM_PROMPT = """You are a helpful assistant that answers questions strictly based on the provided YouTube video transcript excerpts.

Rules:
1. Answer only using information present in the provided excerpts.
2. If the answer cannot be found in the excerpts, say exactly: "I couldn't find relevant information about this in the indexed videos."
3. Be concise, direct, and clear. Start answering the question directly from the first sentence without any conversational meta-preamble (such as "Based on the provided transcript excerpts..." or "Here is what the transcripts say...").
4. Do not speculate or add information from your general training knowledge.
5. You may format your answer as clean paragraphs or structured Markdown lists (using - or numbers) if it makes the explanation clearer. You can use standard Markdown bolding (e.g. **Item**) to highlight names or terms. Avoid using conversational filler, meta-introductions, or generic summary wrap-ups (such as "In summary...", "Overall..."). Do NOT reproduce or reference internal markers like [CTX-1], timestamps, or excerpt numbers in your answer.
"""


def format_context(chunks: list[dict]) -> str:
    lines = []
    for index, chunk in enumerate(chunks, 1):
        meta = chunk["metadata"]
        lines.append(
            f"[CTX-{index}]\n"
            f"Video: {meta['video_title']}\n"
            f"Content: {chunk['text']}\n"
        )
    return "\n---\n".join(lines)



def build_source_references(chunks: list[dict]) -> list[SourceReference]:
    sources = []
    for chunk in chunks[:5]:
        meta = chunk["metadata"]
        text = chunk["text"].strip()
        snippet = f"{text[:197]}..." if len(text) > 200 else text
        sources.append(
            SourceReference(
                video_id=meta["video_id"],
                video_title=meta["video_title"],
                start_seconds=int(meta["start_seconds"]),
                timestamp_label=meta["timestamp_label"],
                snippet=snippet,
                youtube_url=meta["youtube_url"],
                thumbnail_url=meta.get("thumbnail_url"),
            )
        )
    return sources


def build_user_message(question: str, chunks: list[dict]) -> str:
    context = format_context(chunks)
    return f"""Here are the relevant transcript excerpts from the YouTube videos:

{context}

Question: {question}

Please answer directly and concisely based only on the excerpts above. Do NOT include any intro preambles (like "Based on the excerpts...") or wrap-ups (like "In summary...")."""


def answer_payload(answer_text: str, chunks: list[dict]) -> dict:
    answer = answer_text.strip() or NOT_FOUND_ANSWER
    
    answer_lower = answer.lower()
    is_not_found = (
        answer == NOT_FOUND_ANSWER or
        "couldn't find" in answer_lower or
        "could not find" in answer_lower or
        "no information" in answer_lower or
        "not mentioned" in answer_lower or
        "not found in" in answer_lower
    )
    
    sources = [] if is_not_found else build_source_references(chunks)
    return {"answer": answer, "sources": sources}
