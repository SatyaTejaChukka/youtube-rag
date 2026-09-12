from pathlib import Path

from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker

from app.config import settings
from app.models.db_models import Base


def _sqlite_url() -> str:
    db_path = Path(settings.sqlite_db_path)
    if db_path.parent != Path("."):
        db_path.parent.mkdir(parents=True, exist_ok=True)
    return f"sqlite+aiosqlite:///{settings.sqlite_db_path}"


engine = create_async_engine(_sqlite_url(), connect_args={"timeout": 30.0}, echo=False)
AsyncSessionLocal = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


async def init_db() -> None:
    from sqlalchemy import text
    async with engine.begin() as conn:
        await conn.execute(text("PRAGMA journal_mode=WAL;"))
        await conn.execute(text("PRAGMA synchronous=NORMAL;"))
        await conn.run_sync(Base.metadata.create_all)
        
    async with engine.connect() as conn:
        # 1. Run migrations for parent columns on chunks table if they don't exist
        result = await conn.execute(text("PRAGMA table_info(chunks)"))
        columns = [row[1] for row in result.fetchall()]
        
        if "parent_text" not in columns:
            await conn.execute(text("ALTER TABLE chunks ADD COLUMN parent_text TEXT"))
        if "parent_start_seconds" not in columns:
            await conn.execute(text("ALTER TABLE chunks ADD COLUMN parent_start_seconds FLOAT"))
        if "parent_end_seconds" not in columns:
            await conn.execute(text("ALTER TABLE chunks ADD COLUMN parent_end_seconds FLOAT"))
            
        # 2. Create indexes for foreign keys if they don't exist
        await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_videos_source_id ON videos(source_id);"))
        await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_chunks_video_id ON chunks(video_id);"))
        await conn.execute(text("CREATE INDEX IF NOT EXISTS ix_chunks_source_id ON chunks(source_id);"))
            
        # 3. Create FTS5 virtual table if it doesn't exist
        await conn.execute(text("""
            CREATE VIRTUAL TABLE IF NOT EXISTS chunk_fts USING fts5(
                chunk_id,
                source_id,
                video_id,
                text
            )
        """))
        
        # 3. Create triggers to sync inserts/deletes in real time
        await conn.execute(text("""
            CREATE TRIGGER IF NOT EXISTS after_chunk_insert AFTER INSERT ON chunks BEGIN
                INSERT INTO chunk_fts(chunk_id, source_id, video_id, text)
                VALUES (new.id, new.source_id, new.video_id, new.text);
            END;
        """))
        
        await conn.execute(text("""
            CREATE TRIGGER IF NOT EXISTS after_chunk_delete AFTER DELETE ON chunks BEGIN
                DELETE FROM chunk_fts WHERE chunk_id = old.id;
            END;
        """))
        
        # 4. Backfill existing chunks if FTS5 is empty but SQLite chunks table has records
        count_fts = (await conn.execute(text("SELECT COUNT(*) FROM chunk_fts"))).scalar()
        if count_fts == 0:
            await conn.execute(text("""
                INSERT INTO chunk_fts(chunk_id, source_id, video_id, text)
                SELECT id, source_id, video_id, text FROM chunks;
            """))
            
        await conn.commit()


async def get_db():
    async with AsyncSessionLocal() as session:
        yield session

