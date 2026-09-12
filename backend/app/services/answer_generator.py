import json
from typing import AsyncGenerator
from app.services._answer_common import build_source_references, NOT_FOUND_ANSWER
from app.services.provider_resolver import ProviderCredentials


async def generate_answer(
    question: str,
    chunks: list[dict],
    creds: ProviderCredentials,
    model: str | None = None,
    temperature: float | None = None,
) -> dict:
    if creds.provider == "groq":
        from app.services._answer_groq import generate_answer as generate_groq_answer

        return await generate_groq_answer(question, chunks, creds.api_key, model=model, temperature=temperature)

    if creds.provider == "ollama":
        from app.services._answer_ollama import generate_answer as generate_ollama_answer

        return await generate_ollama_answer(question, chunks, model=model, temperature=temperature)

    raise RuntimeError(
        f"Unsupported LLM Provider: {creds.provider}. Supported options are 'groq' or 'ollama'."
    )


async def generate_answer_stream(
    question: str,
    chunks: list[dict],
    creds: ProviderCredentials,
    meta: dict | None = None,
    model: str | None = None,
    temperature: float | None = None,
) -> AsyncGenerator[str, None]:
    if not chunks:
        yield f"data: {json.dumps({'token': NOT_FOUND_ANSWER})}\n\n"
        done_payload = {"done": True, "sources": []}
        if meta:
            if "retrieval_ms" in meta:
                done_payload["retrieval_ms"] = meta["retrieval_ms"]
            if "model" in meta:
                done_payload["model"] = meta["model"]
        yield f"data: {json.dumps(done_payload)}\n\n"
        return

    if creds.provider == "groq":
        from app.services._answer_groq import generate_answer_stream as generate_groq_stream
        stream = generate_groq_stream(question, chunks, creds.api_key, model=model, temperature=temperature)
    elif creds.provider == "ollama":
        from app.services._answer_ollama import generate_answer_stream as generate_ollama_stream
        stream = generate_ollama_stream(question, chunks, model=model, temperature=temperature)
    else:
        raise RuntimeError(
            f"Unsupported LLM Provider: {creds.provider}. Supported options are 'groq' or 'ollama'."
        )

    async for token in stream:
        if token:
            yield f"data: {json.dumps({'token': token})}\n\n"

    sources = build_source_references(chunks)
    sources_serialized = [s.model_dump() for s in sources]
    done_payload = {"done": True, "sources": sources_serialized}
    if meta:
        if "retrieval_ms" in meta:
            done_payload["retrieval_ms"] = meta["retrieval_ms"]
        if "model" in meta:
            done_payload["model"] = meta["model"]
    yield f"data: {json.dumps(done_payload)}\n\n"


__all__ = ["generate_answer", "generate_answer_stream", "build_source_references"]

