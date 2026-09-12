import pytest
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker

from app.models.db_models import Base
from app.services.metadata_store import delete_source_data, list_sources, save_source, save_video


@pytest.fixture
async def test_db():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    async with async_session() as session:
        yield session

    await engine.dispose()


@pytest.mark.anyio
async def test_list_sources_empty(test_db):
    sources = await list_sources(test_db)
    assert sources == []


@pytest.mark.anyio
async def test_list_sources_with_data(test_db, monkeypatch):
    # Mock vector_store.delete_by_source so Chroma isn't required for DB tests
    async def mock_delete(source_id):
        pass

    monkeypatch.setattr("app.services.metadata_store.delete_by_source", mock_delete)

    # 1. Save two sources
    await save_source(
        test_db,
        source_id="src_1",
        source_type="channel",
        meta={"title": "Channel One", "channel_id": "c1", "channel_title": "Creator 1"},
        url="https://youtube.com/@c1",
        video_count=2,
    )
    await save_video(
        test_db,
        video_id="vid_1",
        source_id="src_1",
        meta={"title": "Video 1", "thumbnail_url": "https://img.youtube.com/vi/vid_1/default.jpg"},
        transcript_available=True,
    )
    await save_video(
        test_db,
        video_id="vid_2",
        source_id="src_1",
        meta={"title": "Video 2", "thumbnail_url": "https://img.youtube.com/vi/vid_2/default.jpg"},
        transcript_available=True,
    )

    await save_source(
        test_db,
        source_id="src_2",
        source_type="video",
        meta={"title": "Single Video", "channel_id": "c2", "channel_title": "Creator 2"},
        url="https://youtube.com/watch?v=vid_3",
        video_count=1,
    )
    await save_video(
        test_db,
        video_id="vid_3",
        source_id="src_2",
        meta={"title": "Single Video", "thumbnail_url": "https://img.youtube.com/vi/vid_3/default.jpg"},
        transcript_available=True,
    )

    # 2. List sources
    sources = await list_sources(test_db)
    assert len(sources) == 2
    
    # Check src_1 details
    src1_item = next(s for s in sources if s["source_id"] == "src_1")
    assert src1_item["title"] == "Channel One"
    assert src1_item["video_count"] == 2
    assert src1_item["thumbnail_url"] == "https://img.youtube.com/vi/vid_1/default.jpg"

    # Check src_2 details
    src2_item = next(s for s in sources if s["source_id"] == "src_2")
    assert src2_item["title"] == "Single Video"
    assert src2_item["video_count"] == 1
    assert src2_item["thumbnail_url"] == "https://img.youtube.com/vi/vid_3/default.jpg"

    # 3. Delete src_1 and verify list_sources
    await delete_source_data(test_db, "src_1")
    remaining = await list_sources(test_db)
    assert len(remaining) == 1
    assert remaining[0]["source_id"] == "src_2"
