from datetime import datetime
from typing import Optional
from sqlmodel import Field, SQLModel
from enum import Enum


class AnchorType(str, Enum):
    PLACE = "place"
    ORGANIZATION = "organization"
    RELATION = "relation"
    GROUP = "group"
    INTEREST = "interest"


class MemoryBase(SQLModel):
    name: str = Field(index=True)
    role: Optional[str] = Field(default=None)
    anchor_type: Optional[str] = Field(default=None)
    anchor_value: Optional[str] = Field(default=None, index=True)
    note: Optional[str] = Field(default=None)


class Memory(MemoryBase, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)


class MemoryCreate(MemoryBase):
    pass


class MemoryUpdate(SQLModel):
    name: Optional[str] = None
    role: Optional[str] = None
    anchor_type: Optional[str] = None
    anchor_value: Optional[str] = None
    note: Optional[str] = None


class MemoryRead(MemoryBase):
    id: int
    created_at: datetime
    updated_at: datetime
