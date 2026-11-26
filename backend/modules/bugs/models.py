from sqlalchemy import Column, DateTime, Integer, String, Text, func

from core.database import Base


class Bugs(Base):
    __tablename__ = "Bugs"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    requestor_email = Column(String(255), nullable=True)
    subject = Column(Text, nullable=True)
    issue_details = Column(Text, nullable=True)
    tool = Column(String(255), nullable=True)
    severity = Column(String(50), nullable=True, default="Medium")
    status = Column(String(50), nullable=True, default="open")
    created_at = Column(DateTime, server_default=func.now(), nullable=True)
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now(), nullable=True)
    deleted_at = Column(DateTime, nullable=True)


__all__ = ["Bugs"]
