import time
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.models.api_models import AskRequest, AskResponse
from app.services.answer_generator import generate_answer
from app.services.embedder import embed_text
from app.services.retriever import retrieve_chunks
from app.services.provider_resolver import resolve_provider


router = APIRouter()

QUERY_PREFIX = "Represent this sentence for searching relevant passages: "


@router.post("/", response_model=AskResponse)
async def ask_question(
    request: AskRequest,
    req: Request,
    db: AsyncSession = Depends(get_db),
) -> AskResponse:
    question = request.question.strip()
    source_id = request.source_id.strip() if request.source_id else None

    if not question:
        raise HTTPException(status_code=400, detail="Question cannot be empty")
    if not source_id:
        raise HTTPException(status_code=400, detail="source_id cannot be empty")

    try:
        provider_creds = resolve_provider(req)
        reranker = req.headers.get("X-Reranker", "none").lower()
        top_k_str = req.headers.get("X-Top-K")
        top_k = int(top_k_str) if top_k_str and top_k_str.isdigit() else settings.retrieval_top_k
        top_k = max(1, min(20, top_k))
        
        custom_model = req.headers.get("X-Model")
        custom_model = custom_model.strip() if custom_model else None
        
        custom_temp_str = req.headers.get("X-Temperature")
        custom_temp = None
        if custom_temp_str:
            try:
                custom_temp = float(custom_temp_str)
            except ValueError:
                pass

        db_session = db if hasattr(db, "execute") else None
        
        t0 = time.perf_counter()
        question_embedding = await embed_text(f"{QUERY_PREFIX}{question}")
        chunks = await retrieve_chunks(
            query_text=question,
            query_embedding=question_embedding,
            source_id=source_id,
            db=db_session,
            reranker_type=reranker,
            top_k=top_k,
        )
        retrieval_ms = int((time.perf_counter() - t0) * 1000)

        active_model = custom_model or (
            settings.groq_model if provider_creds.provider == "groq" else settings.ollama_model
        )
        model_name = (
            f"Groq · {active_model}"
            if provider_creds.provider == "groq"
            else f"Ollama · {active_model}"
        )

        import inspect
        sig = inspect.signature(generate_answer)
        gen_kwargs = {}
        if "model" in sig.parameters:
            gen_kwargs["model"] = custom_model
        if "temperature" in sig.parameters:
            gen_kwargs["temperature"] = custom_temp

        result = await generate_answer(
            question, chunks, provider_creds, **gen_kwargs
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Answer generation failed: {exc}") from exc

    return AskResponse(
        question=question,
        answer=result["answer"],
        sources=result["sources"],
        retrieval_ms=retrieval_ms,
        model=model_name,
    )


@router.post("/stream")
async def ask_question_stream(
    request: AskRequest,
    req: Request,
    db: AsyncSession = Depends(get_db),
) -> StreamingResponse:
    question = request.question.strip()
    source_id = request.source_id.strip() if request.source_id else None

    if not question:
        raise HTTPException(status_code=400, detail="Question cannot be empty")
    if not source_id:
        raise HTTPException(status_code=400, detail="source_id cannot be empty")

    try:
        provider_creds = resolve_provider(req)
        reranker = req.headers.get("X-Reranker", "none").lower()
        top_k_str = req.headers.get("X-Top-K")
        top_k = int(top_k_str) if top_k_str and top_k_str.isdigit() else settings.retrieval_top_k
        top_k = max(1, min(20, top_k))

        custom_model = req.headers.get("X-Model")
        custom_model = custom_model.strip() if custom_model else None

        custom_temp_str = req.headers.get("X-Temperature")
        custom_temp = None
        if custom_temp_str:
            try:
                custom_temp = float(custom_temp_str)
            except ValueError:
                pass

        db_session = db if hasattr(db, "execute") else None
        
        t0 = time.perf_counter()
        question_embedding = await embed_text(f"{QUERY_PREFIX}{question}")
        chunks = await retrieve_chunks(
            query_text=question,
            query_embedding=question_embedding,
            source_id=source_id,
            db=db_session,
            reranker_type=reranker,
            top_k=top_k,
        )
        retrieval_ms = int((time.perf_counter() - t0) * 1000)

        active_model = custom_model or (
            settings.groq_model if provider_creds.provider == "groq" else settings.ollama_model
        )
        model_name = (
            f"Groq · {active_model}"
            if provider_creds.provider == "groq"
            else f"Ollama · {active_model}"
        )
        
        from app.services.answer_generator import generate_answer_stream
        import inspect

        sig_stream = inspect.signature(generate_answer_stream)
        stream_kwargs = {}
        if "meta" in sig_stream.parameters:
            stream_kwargs["meta"] = {"retrieval_ms": retrieval_ms, "model": model_name}
        if "model" in sig_stream.parameters:
            stream_kwargs["model"] = custom_model
        if "temperature" in sig_stream.parameters:
            stream_kwargs["temperature"] = custom_temp
        
        generator = generate_answer_stream(
            question,
            chunks,
            provider_creds,
            **stream_kwargs
        )
        
        return StreamingResponse(
            generator,
            media_type="text/event-stream",
            headers={
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
                "X-Accel-Buffering": "no",
            }
        )
    except RuntimeError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Streaming answer generation failed: {exc}") from exc

