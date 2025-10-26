from datetime import datetime
from typing import List, Optional
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlmodel import Session, SQLModel, create_engine, select, or_

from models import Memory, MemoryCreate, MemoryRead, MemoryUpdate

# Database setup
DATABASE_URL = "sqlite:///./remembered.db"
engine = create_engine(DATABASE_URL, echo=True, connect_args={"check_same_thread": False})


def create_db_and_tables():
    SQLModel.metadata.create_all(engine)


# FastAPI app
app = FastAPI(title="Remembered API", version="1.0.0")

# CORS middleware for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify your frontend domain
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    create_db_and_tables()


@app.get("/")
def root():
    return {"message": "Remembered API is running"}


@app.post("/memories", response_model=MemoryRead, status_code=201)
def create_memory(memory: MemoryCreate):
    """Create a new memory."""
    with Session(engine) as session:
        db_memory = Memory.model_validate(memory)
        session.add(db_memory)
        session.commit()
        session.refresh(db_memory)
        return db_memory


@app.get("/memories", response_model=List[MemoryRead])
def get_memories(
    query: Optional[str] = Query(None, description="Search in name, role, anchor_value, and note")
):
    """Get all memories, optionally filtered by search query."""
    with Session(engine) as session:
        statement = select(Memory)

        if query:
            search_pattern = f"%{query}%"
            statement = statement.where(
                or_(
                    Memory.name.ilike(search_pattern),
                    Memory.role.ilike(search_pattern),
                    Memory.anchor_value.ilike(search_pattern),
                    Memory.note.ilike(search_pattern),
                )
            )

        statement = statement.order_by(Memory.created_at.desc())
        memories = session.exec(statement).all()
        return memories


@app.get("/memories/{memory_id}", response_model=MemoryRead)
def get_memory(memory_id: int):
    """Get a specific memory by ID."""
    with Session(engine) as session:
        memory = session.get(Memory, memory_id)
        if not memory:
            raise HTTPException(status_code=404, detail="Memory not found")
        return memory


@app.put("/memories/{memory_id}", response_model=MemoryRead)
def update_memory(memory_id: int, memory_update: MemoryUpdate):
    """Update a memory."""
    with Session(engine) as session:
        db_memory = session.get(Memory, memory_id)
        if not db_memory:
            raise HTTPException(status_code=404, detail="Memory not found")

        update_data = memory_update.model_dump(exclude_unset=True)
        for key, value in update_data.items():
            setattr(db_memory, key, value)

        db_memory.updated_at = datetime.utcnow()
        session.add(db_memory)
        session.commit()
        session.refresh(db_memory)
        return db_memory


@app.delete("/memories/{memory_id}", status_code=204)
def delete_memory(memory_id: int):
    """Delete a memory."""
    with Session(engine) as session:
        memory = session.get(Memory, memory_id)
        if not memory:
            raise HTTPException(status_code=404, detail="Memory not found")

        session.delete(memory)
        session.commit()
        return None


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
