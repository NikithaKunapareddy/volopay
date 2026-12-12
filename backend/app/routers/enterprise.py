from datetime import datetime, timezone
from decimal import Decimal
from fastapi import APIRouter, Depends, Query
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.dependencies import get_current_auth
from app.models.buyer import BuyerProfile
from app.models.invoice import InvoiceCase
from app.models.purchase_order import PurchaseOrder
from app.models.validation import ValidationFinding, ValidationRun
from app.security.auth import AuthContext

router = APIRouter(tags=["enterprise"])


@router.get("/api/v1/search")
async def global_search(
    q: str = Query(default="", max_length=100),
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncSession = Depends(get_db),
):
    term = q.strip()
    pattern = f"%{term}%" if term else "%"

    inv_stmt = (
        select(InvoiceCase)
        .options(selectinload(InvoiceCase.buyer))
        .where(InvoiceCase.workspace_id == auth.workspace_id)
    )
    if term:
        inv_stmt = inv_stmt.where(
            InvoiceCase.invoice_number.ilike(pattern) | InvoiceCase.supplier_name.ilike(pattern)
        )
    invoices = list((await db.execute(inv_stmt.order_by(desc(InvoiceCase.updated_at)).limit(6))).scalars().all())

    buyer_stmt = select(BuyerProfile).where(BuyerProfile.workspace_id == auth.workspace_id)
    if term:
        buyer_stmt = buyer_stmt.where(BuyerProfile.name.ilike(pattern))
    buyers = list((await db.execute(buyer_stmt.order_by(BuyerProfile.name.asc()).limit(5))).scalars().all())

    po_stmt = (
        select(PurchaseOrder)
        .options(selectinload(PurchaseOrder.buyer))
        .where(PurchaseOrder.workspace_id == auth.workspace_id)
    )
    if term:
        po_stmt = po_stmt.where(PurchaseOrder.po_number.ilike(pattern))
    pos = list((await db.execute(po_stmt.order_by(desc(PurchaseOrder.po_date)).limit(5))).scalars().all())

    return {
        "invoices": [
            {
                "id": str(i.id),
                "invoice_number": i.invoice_number,
                "buyer_name": i.buyer.name if i.buyer else "",
                "status": i.status,
                "total_amount": str(i.total_amount),
                "currency": i.currency,
            }
            for i in invoices
        ],
        "buyers": [
            {"id": str(b.id), "name": b.name, "currency": b.default_currency}
            for b in buyers
        ],
        "purchase_orders": [
            {
                "id": str(p.id),
                "po_number": p.po_number,
                "buyer_name": p.buyer.name if p.buyer else "",
                "status": p.status,
            }
            for p in pos
        ],
    }


@router.get("/api/v1/exceptions")
async def list_prioritized_exceptions(
    status_filter: str = Query(default="OPEN"),
    severity: str | None = None,
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncSession = Depends(get_db),
):
    # Return findings from the latest validation run of each invoice
    runs_stmt = (
        select(ValidationRun)
        .where(ValidationRun.workspace_id == auth.workspace_id)
        .order_by(ValidationRun.run_number.desc())
    )
    latest_run_ids: dict = {}
    for r in (await db.execute(runs_stmt)).scalars().all():
        if r.invoice_id not in latest_run_ids:
            latest_run_ids[r.invoice_id] = r.id

    if not latest_run_ids:
        return {"items": []}

    stmt = (
        select(ValidationFinding, InvoiceCase, BuyerProfile)
        .join(InvoiceCase, InvoiceCase.id == ValidationFinding.invoice_id)
        .join(BuyerProfile, BuyerProfile.id == InvoiceCase.buyer_id)
        .where(
            ValidationFinding.workspace_id == auth.workspace_id,
            ValidationFinding.validation_run_id.in_(list(latest_run_ids.values())),
        )
    )
    if status_filter and status_filter.upper() != "ALL":
        stmt = stmt.where(ValidationFinding.status == status_filter.upper())
    if severity:
        stmt = stmt.where(ValidationFinding.severity == severity.upper())

    rows = (await db.execute(stmt)).all()
    items = []
    for f, inv, buyer in rows:
        sev_weight = 100 if f.severity == "ERROR" else (40 if f.severity == "WARNING" else 10)
        val_score = float(Decimal(str(inv.total_amount))) / 1000.0
        priority_score = round(sev_weight + min(val_score, 100.0), 1)
        items.append(
            {
                "id": str(f.id),
                "invoice_id": str(inv.id),
                "invoice_number": inv.invoice_number,
                "buyer_id": str(buyer.id),
                "buyer_name": buyer.name,
                "currency": inv.currency,
                "invoice_amount": str(inv.total_amount),
                "due_date": inv.due_date.isoformat() if inv.due_date else None,
                "finding_code": f.finding_code,
                "category": f.category,
                "severity": f.severity,
                "title": f.title,
                "description": f.description,
                "expected_value": f.expected_value,
                "actual_value": f.actual_value,
                "status": f.status,
                "priority_score": priority_score,
                "created_at": f.created_at.isoformat(),
            }
        )
    items.sort(key=lambda x: x["priority_score"], reverse=True)
    return {"items": items}


@router.get("/api/v1/dashboard/analytics")
async def dashboard_analytics(
    auth: AuthContext = Depends(get_current_auth),
    db: AsyncSession = Depends(get_db),
):
    invoices = list(
        (
            await db.execute(
                select(InvoiceCase)
                .options(selectinload(InvoiceCase.buyer))
                .where(InvoiceCase.workspace_id == auth.workspace_id)
            )
        )
        .scalars()
        .unique()
        .all()
    )
    today = datetime.now(timezone.utc).date()

    overdue_count = 0
    overdue_value = Decimal("0.00")
    buyer_perf: dict[str, dict] = {}
    aging = {"Current": 0, "1-30 Days": 0, "31-60 Days": 0, "60+ Days": 0}

    for inv in invoices:
        amt = Decimal(str(inv.total_amount))
        bname = inv.buyer.name if inv.buyer else "Unknown"
        bp = buyer_perf.setdefault(
            bname, {"buyer": bname, "total": 0, "ready": 0, "blocked": 0, "value": 0.0}
        )
        bp["total"] += 1
        bp["value"] += float(amt)
        if inv.status in {"READY_FOR_SUBMISSION", "SUBMITTED", "ACKNOWLEDGED", "PAID"}:
            bp["ready"] += 1
        if inv.status == "BLOCKED":
            bp["blocked"] += 1

        if inv.status != "PAID" and inv.due_date:
            diff = (today - inv.due_date).days
            if diff <= 0:
                aging["Current"] += 1
            elif diff <= 30:
                overdue_count += 1
                overdue_value += amt
                aging["1-30 Days"] += 1
            elif diff <= 60:
                overdue_count += 1
                overdue_value += amt
                aging["31-60 Days"] += 1
            else:
                overdue_count += 1
                overdue_value += amt
                aging["60+ Days"] += 1

    exc_rows = (
        await db.execute(
            select(ValidationFinding.category)
            .where(
                ValidationFinding.workspace_id == auth.workspace_id,
                ValidationFinding.status == "OPEN",
            )
        )
    ).scalars().all()
    cat_counts: dict[str, int] = {}
    for cat in exc_rows:
        cat_counts[cat] = cat_counts.get(cat, 0) + 1

    return {
        "overdue_count": overdue_count,
        "overdue_value": str(overdue_value),
        "buyer_performance": sorted(buyer_perf.values(), key=lambda x: x["value"], reverse=True)[:6],
        "exception_breakdown": [
            {"category": k.replace("_", " ").title(), "count": v}
            for k, v in sorted(cat_counts.items(), key=lambda x: x[1], reverse=True)
        ],
        "aging_buckets": [{"bucket": k, "count": v} for k, v in aging.items()],
    }
