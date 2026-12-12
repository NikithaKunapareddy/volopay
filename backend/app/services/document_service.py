import hashlib
import re
import uuid
from fastapi import HTTPException, UploadFile, status
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.config import get_settings
from app.models.invoice import Document, InvoiceCase
from app.schemas.invoice import DocumentResponse
from app.security.auth import AuthContext
from app.services.activity_service import record_activity
from app.services.invoice_service import get_invoice_orm
from app.storage.service import get_storage_backend

ALLOWED_MIME_TYPES = {
    "application/pdf",
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
}

ALLOWED_DOCUMENT_TYPES = {
    "INVOICE_PDF",
    "PURCHASE_ORDER",
    "GOODS_RECEIPT",
    "DELIVERY_PROOF",
    "QUALITY_CERTIFICATE",
    "SIGNED_INVOICE",
    "OTHER",
}


def _safe_filename(name: str) -> str:
    clean = re.sub(r"[^a-zA-Z0-9._-]+", "_", name.strip())
    return clean[:180] or "document"


def _to_doc_response(doc: Document) -> DocumentResponse:
    return DocumentResponse(
        id=doc.id,
        workspace_id=doc.workspace_id,
        invoice_id=doc.invoice_id,
        buyer_id=doc.buyer_id,
        document_type=doc.document_type,
        file_name=doc.file_name,
        mime_type=doc.mime_type,
        file_size=doc.file_size,
        sha256_hash=doc.sha256_hash,
        uploaded_by=doc.uploaded_by,
        created_at=doc.created_at,
        invoice_number=doc.invoice.invoice_number if doc.invoice else None,
        buyer_name=doc.buyer.name if doc.buyer else None,
    )


async def list_workspace_documents(
    db: AsyncSession,
    workspace_id: uuid.UUID,
    *,
    invoice_id: uuid.UUID | None = None,
    buyer_id: uuid.UUID | None = None,
    document_type: str | None = None,
    search: str | None = None,
) -> list[DocumentResponse]:
    stmt = (
        select(Document)
        .options(selectinload(Document.invoice), selectinload(Document.buyer))
        .where(Document.workspace_id == workspace_id)
    )
    if invoice_id:
        stmt = stmt.where(Document.invoice_id == invoice_id)
    if buyer_id:
        stmt = stmt.where(Document.buyer_id == buyer_id)
    if document_type:
        stmt = stmt.where(Document.document_type == document_type.upper())
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(Document.file_name.ilike(pattern))
    stmt = stmt.order_by(desc(Document.created_at))
    docs = list((await db.execute(stmt)).scalars().unique().all())
    return [_to_doc_response(d) for d in docs]


async def get_document(
    db: AsyncSession,
    workspace_id: uuid.UUID,
    document_id: uuid.UUID,
) -> Document:
    stmt = (
        select(Document)
        .options(selectinload(Document.invoice), selectinload(Document.buyer))
        .where(Document.workspace_id == workspace_id, Document.id == document_id)
    )
    doc = (await db.execute(stmt)).scalar_one_or_none()
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    return doc


async def upload_invoice_document(
    db: AsyncSession,
    auth: AuthContext,
    invoice_id: uuid.UUID,
    *,
    document_type: str,
    upload: UploadFile,
) -> DocumentResponse:
    auth.require_write_role()
    settings = get_settings()
    inv: InvoiceCase = await get_invoice_orm(db, auth.workspace_id, invoice_id)

    doc_type = document_type.strip().upper()
    if doc_type not in ALLOWED_DOCUMENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported document_type '{doc_type}'. Allowed: {sorted(ALLOWED_DOCUMENT_TYPES)}",
        )

    mime_type = (upload.content_type or "application/octet-stream").lower()
    if mime_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file type. Allowed types: PDF, JPEG, PNG, WEBP.",
        )

    data = await upload.read()
    if not data:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")
    if len(data) > settings.MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum size limit of {settings.MAX_UPLOAD_BYTES // (1024 * 1024)} MB.",
        )

    sha256_hash = hashlib.sha256(data).hexdigest()
    safe_name = _safe_filename(upload.filename or "document.pdf")
    doc_id = uuid.uuid4()
    storage_path = f"workspaces/{auth.workspace_id}/invoices/{inv.id}/{doc_id}_{safe_name}"

    storage = get_storage_backend()
    await storage.upload_bytes(storage_path, data, mime_type)

    doc = Document(
        id=doc_id,
        workspace_id=auth.workspace_id,
        invoice_id=inv.id,
        buyer_id=inv.buyer_id,
        document_type=doc_type,
        file_name=upload.filename or safe_name,
        storage_path=storage_path,
        mime_type=mime_type,
        file_size=len(data),
        sha256_hash=sha256_hash,
        uploaded_by=auth.user_id,
    )
    db.add(doc)

    await record_activity(
        db,
        workspace_id=auth.workspace_id,
        entity_type="INVOICE",
        entity_id=inv.id,
        action="DOCUMENT_UPLOADED",
        description=f"Uploaded {doc_type} document '{doc.file_name}' to invoice {inv.invoice_number}.",
        actor_user_id=auth.user_id,
        actor_label=auth.actor_label,
        metadata={"document_id": str(doc.id), "sha256_hash": sha256_hash, "file_size": len(data)},
    )
    await db.commit()
    loaded = await get_document(db, auth.workspace_id, doc.id)
    return _to_doc_response(loaded)


async def delete_invoice_document(
    db: AsyncSession,
    auth: AuthContext,
    document_id: uuid.UUID,
) -> dict:
    auth.require_write_role()
    doc = await get_document(db, auth.workspace_id, document_id)
    storage = get_storage_backend()
    await storage.delete_object(doc.storage_path)

    inv_id = doc.invoice_id
    file_name = doc.file_name
    doc_type = doc.document_type

    await db.delete(doc)
    await record_activity(
        db,
        workspace_id=auth.workspace_id,
        entity_type="INVOICE",
        entity_id=inv_id,
        action="DOCUMENT_REMOVED",
        description=f"Removed {doc_type} document '{file_name}'.",
        actor_user_id=auth.user_id,
        actor_label=auth.actor_label,
    )
    await db.commit()
    return {"status": "deleted", "document_id": str(document_id)}


async def get_document_download_url(
    db: AsyncSession,
    auth: AuthContext,
    document_id: uuid.UUID,
    expires_in: int = 300,
) -> dict:
    doc = await get_document(db, auth.workspace_id, document_id)
    storage = get_storage_backend()
    url = await storage.create_signed_url(doc.storage_path, expires_in=expires_in)
    return {
        "document_id": str(doc.id),
        "file_name": doc.file_name,
        "mime_type": doc.mime_type,
        "download_url": url,
        "expires_in_seconds": expires_in,
    }
