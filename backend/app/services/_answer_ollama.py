import asyncio
from functools import partial
from typing import Any, AsyncGenerator

from app.config import settings
from app.services._answer_common import (
    NOT_FOUND_ANSWER,
    SYSTEM_PROMPT,
    answer_payload,
    build_user_message,
)


_client: Any | None = None
_async_client: Any | None = None


def _get_client() -> Any:
    global _client
    if _client is None:
        import ollama

        _client = ollama.Client(host=settings.ollama_base_url)
    return _client


def _get_async_client() -> Any:
    global _async_client
    if _async_client is None:
        import ollama

        _async_client = ollama.AsyncClient(host=settings.ollama_base_url)
    return _async_client


def _chat_sync(
    question: str,
    chunks: list[dict],
    model: str | None = None,
    temperature: float | None = None,
) -> str:
    target_model = model.strip() if model and model.strip() else settings.ollama_model
    target_temp = temperature if temperature is not None else 0.3
    response = _get_client().chat(
        model=target_model,
        options={"temperature": target_temp, "num_predict": 1024},
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": build_user_message(question, chunks)},
        ],
    )
    return response["message"]["content"]


async def generate_answer(
    question: str,
    chunks: list[dict],
    model: str | None = None,
    temperature: float | None = None,
) -> dict:
    if not chunks:
        return {"answer": NOT_FOUND_ANSWER, "sources": []}

    answer_text = await asyncio.to_thread(
        partial(_chat_sync, question, chunks, model, temperature)
    )
    return answer_payload(answer_text, chunks)


async def generate_answer_stream(
    question: str,
    chunks: list[dict],
    model: str | None = None,
    temperature: float | None = None,
) -> AsyncGenerator[str, None]:
    if not chunks:
        return

    target_model = model.strip() if model and model.strip() else settings.ollama_model
    target_temp = temperature if temperature is not None else 0.3

    client = _get_async_client()
    response = await client.chat(
        model=target_model,
        options={"temperature": target_temp, "num_predict": 1024},
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": build_user_message(question, chunks)},
        ],
        stream=True,
    )

    async for chunk in response:
        content = chunk.get("message", {}).get("content", "")
        if content:
            yield content

