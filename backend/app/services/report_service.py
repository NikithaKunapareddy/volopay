import csv
import io
import uuid
from collections import defaultdict
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.buyer import BuyerProfile
from app.models.invoice import InvoiceCase
from app.models.validation import ValidationFinding, ValidationRun
from app.models.workspace import Workspace
from app.schemas.audit import DashboardSummaryResponse
from app.services.invoice_service import get_invoice_orm, list_validation_runs


async def get_dashboard_summary(
    db: AsyncSession,
    workspace_id: uuid.UUID,
) -> DashboardSummaryResponse:
    stmt = (
        select(InvoiceCase)
        .options(selectinload(InvoiceCase.buyer), selectinload(InvoiceCase.purchase_order))
        .where(InvoiceCase.workspace_id == workspace_id)
        .order_by(desc(InvoiceCase.updated_at))
    )
    invoices = list((await db.execute(stmt)).scalars().unique().all())

    status_counts: dict[str, int] = defaultdict(int)
    status_values: dict[str, Decimal] = defaultdict(lambda: Decimal("0.00"))
    monthly_counts: dict[str, dict] = defaultdict(lambda: {"count": 0, "value": Decimal("0.00")})

    outstanding_value = Decimal("0.00")
    attention_queue: list[dict] = []

    for inv in invoices:
        status_counts[inv.status] += 1
        amt = Decimal(str(inv.total_amount))
        status_values[inv.status] += amt

        month_key = inv.invoice_date.strftime("%Y-%m")
        monthly_counts[month_key]["count"] += 1
        monthly_counts[month_key]["value"] += amt

        if inv.status != "PAID":
            outstanding_value += amt

        if inv.status in {"BLOCKED", "NEEDS_REVIEW", "DISPUTED", "DRAFT"}:
            attention_queue.append(
                {
                    "id": str(inv.id),
                    "invoice_number": inv.invoice_number,
                    "buyer_name": inv.buyer.name if inv.buyer else "",
                    "po_number": inv.purchase_order.po_number if inv.purchase_order else inv.po_reference_text,
                    "currency": inv.currency,
                    "total_amount": str(amt),
                    "status": inv.status,
                    "due_date": inv.due_date.isoformat() if inv.due_date else None,
                    "updated_at": inv.updated_at.isoformat(),
                }
            )

    status_distribution = [
        {"status": k, "count": v} for k, v in sorted(status_counts.items())
    ]
    value_by_status = [
        {"status": k, "value": float(v)} for k, v in sorted(status_values.items())
    ]
    monthly_trend = [
        {"month": m, "count": d["count"], "value": float(d["value"])}
        for m, d in sorted(monthly_counts.items())
    ]

    return DashboardSummaryResponse(
        total_invoices=len(invoices),
        blocked_invoices=status_counts.get("BLOCKED", 0),
        needs_review_invoices=status_counts.get("NEEDS_REVIEW", 0),
        ready_for_submission_invoices=status_counts.get("READY_FOR_SUBMISSION", 0),
        submitted_invoices=status_counts.get("SUBMITTED", 0) + status_counts.get("ACKNOWLEDGED", 0),
        paid_invoices=status_counts.get("PAID", 0),
        outstanding_value=outstanding_value,
        attention_required_count=len(attention_queue),
        status_distribution=status_distribution,
        value_by_status=value_by_status,
        monthly_trend=monthly_trend,
        attention_queue=attention_queue[:10],
    )


async def get_invoice_evidence_report(
    db: AsyncSession,
    workspace_id: uuid.UUID,
    invoice_id: uuid.UUID,
) -> dict:
    inv = await get_invoice_orm(db, workspace_id, invoice_id)
    ws = (
        await db.execute(select(Workspace).where(Workspace.id == workspace_id))
    ).scalar_one()
    runs = await list_validation_runs(db, workspace_id, invoice_id)
    latest_run = runs[0] if runs else None

    findings_data = []
    resolutions_history = []
    if latest_run:
        for f in latest_run.findings:
            findings_data.append(
                {
                    "id": str(f.id),
                    "finding_code": f.finding_code,
                    "category": f.category,
                    "severity": f.severity,
                    "title": f.title,
                    "description": f.description,
                    "expected_value": f.expected_value,
                    "actual_value": f.actual_value,
                    "status": f.status,
                }
            )
            for r in f.resolutions:
                resolutions_history.append(
                    {
                        "finding_id": str(f.id),
                        "finding_title": f.title,
                        "resolution_type": r.resolution_type,
                        "resolution_reason": r.resolution_reason,
                        "created_at": r.created_at.isoformat(),
                    }
                )

    return {
        "report_id": str(uuid.uuid4()),
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "workspace_name": ws.name,
        "invoice_id": str(inv.id),
        "invoice_number": inv.invoice_number,
        "supplier_name": inv.supplier_name,
        "buyer_name": inv.buyer.name if inv.buyer else "",
        "po_number": inv.purchase_order.po_number if inv.purchase_order else None,
        "po_reference_text": inv.po_reference_text,
        "invoice_date": inv.invoice_date.isoformat(),
        "due_date": inv.due_date.isoformat() if inv.due_date else None,
        "currency": inv.currency,
        "subtotal": str(inv.subtotal),
        "discount_amount": str(inv.discount_amount),
        "shipping_amount": str(inv.shipping_amount),
        "other_charges": str(inv.other_charges),
        "tax_amount": str(inv.tax_amount),
        "total_amount": str(inv.total_amount),
        "status": inv.status,
        "submission_status": inv.submission_status,
        "validation_run_id": str(latest_run.id) if latest_run else None,
        "validation_status": latest_run.overall_status if latest_run else None,
        "lines": [
            {
                "item_code": l.item_code,
                "description": l.description,
                "quantity": str(l.quantity),
                "unit_price": str(l.unit_price),
                "discount_amount": str(l.discount_amount),
                "tax_rate": str(l.tax_rate),
                "tax_amount": str(l.tax_amount),
                "line_total": str(l.line_total),
            }
            for l in inv.lines
        ],
        "findings": findings_data,
        "resolutions_history": resolutions_history,
        "documents": [
            {
                "id": str(d.id),
                "document_type": d.document_type,
                "file_name": d.file_name,
                "mime_type": d.mime_type,
                "file_size": d.file_size,
                "sha256_hash": d.sha256_hash,
                "created_at": d.created_at.isoformat(),
            }
            for d in inv.documents
        ],
        "claude_supplied_source_document_names": inv.source_document_names or [],
    }


async def get_outstanding_invoices_report(db: AsyncSession, workspace_id: uuid.UUID) -> list[dict]:
    stmt = (
        select(InvoiceCase)
        .options(selectinload(InvoiceCase.buyer), selectinload(InvoiceCase.purchase_order))
        .where(
            InvoiceCase.workspace_id == workspace_id,
            InvoiceCase.status != "PAID",
        )
        .order_by(InvoiceCase.due_date.asc())
    )
    rows = list((await db.execute(stmt)).scalars().unique().all())
    today = datetime.now(timezone.utc).date()
    return [
        {
            "invoice_id": str(r.id),
            "invoice_number": r.invoice_number,
            "buyer_name": r.buyer.name if r.buyer else "",
            "po_number": r.purchase_order.po_number if r.purchase_order else r.po_reference_text,
            "invoice_date": r.invoice_date.isoformat(),
            "due_date": r.due_date.isoformat() if r.due_date else None,
            "is_overdue": bool(r.due_date and r.due_date < today),
            "currency": r.currency,
            "total_amount": str(r.total_amount),
            "status": r.status,
            "submission_status": r.submission_status,
        }
        for r in rows
    ]


async def get_exceptions_report(db: AsyncSession, workspace_id: uuid.UUID) -> list[dict]:
    stmt = (
        select(ValidationFinding, InvoiceCase, BuyerProfile)
        .join(InvoiceCase, InvoiceCase.id == ValidationFinding.invoice_id)
        .join(BuyerProfile, BuyerProfile.id == InvoiceCase.buyer_id)
        .where(
            ValidationFinding.workspace_id == workspace_id,
            ValidationFinding.status == "OPEN",
        )
        .order_by(desc(ValidationFinding.created_at))
    )
    rows = (await db.execute(stmt)).all()
    return [
        {
            "finding_id": str(f.id),
            "invoice_id": str(inv.id),
            "invoice_number": inv.invoice_number,
            "buyer_name": buyer.name,
            "finding_code": f.finding_code,
            "category": f.category,
            "severity": f.severity,
            "title": f.title,
            "expected_value": f.expected_value,
            "actual_value": f.actual_value,
            "status": f.status,
            "created_at": f.created_at.isoformat(),
        }
        for f, inv, buyer in rows
    ]


async def get_buyer_summary_report(db: AsyncSession, workspace_id: uuid.UUID) -> list[dict]:
    stmt = (
        select(InvoiceCase)
        .options(selectinload(InvoiceCase.buyer))
        .where(InvoiceCase.workspace_id == workspace_id)
    )
    invoices = list((await db.execute(stmt)).scalars().unique().all())
    grouped: dict[str, dict] = {}
    for inv in invoices:
        bname = inv.buyer.name if inv.buyer else "Unknown"
        entry = grouped.setdefault(
            str(inv.buyer_id),
            {
                "buyer_id": str(inv.buyer_id),
                "buyer_name": bname,
                "currency": inv.currency,
                "total_invoices": 0,
                "blocked_count": 0,
                "ready_count": 0,
                "submitted_count": 0,
                "paid_count": 0,
                "total_value": Decimal("0.00"),
            },
        )
        entry["total_invoices"] += 1
        entry["total_value"] += Decimal(str(inv.total_amount))
        if inv.status == "BLOCKED":
            entry["blocked_count"] += 1
        elif inv.status == "READY_FOR_SUBMISSION":
            entry["ready_count"] += 1
        elif inv.status in {"SUBMITTED", "ACKNOWLEDGED"}:
            entry["submitted_count"] += 1
        elif inv.status == "PAID":
            entry["paid_count"] += 1

    return [
        {**v, "total_value": str(v["total_value"])} for v in sorted(grouped.values(), key=lambda x: x["buyer_name"])
    ]


async def get_validation_history_report(db: AsyncSession, workspace_id: uuid.UUID) -> list[dict]:
    stmt = (
        select(ValidationRun, InvoiceCase, BuyerProfile)
        .join(InvoiceCase, InvoiceCase.id == ValidationRun.invoice_id)
        .join(BuyerProfile, BuyerProfile.id == InvoiceCase.buyer_id)
        .where(ValidationRun.workspace_id == workspace_id)
        .order_by(desc(ValidationRun.started_at))
        .limit(200)
    )
    rows = (await db.execute(stmt)).all()
    return [
        {
            "run_id": str(run.id),
            "invoice_id": str(inv.id),
            "invoice_number": inv.invoice_number,
            "buyer_name": buyer.name,
            "run_number": run.run_number,
            "overall_status": run.overall_status,
            "total_checks": run.total_checks,
            "passed_checks": run.passed_checks,
            "failed_checks": run.failed_checks,
            "warning_checks": run.warning_checks,
            "completed_at": run.completed_at.isoformat(),
        }
        for run, inv, buyer in rows
    ]


def rows_to_csv_bytes(rows: list[dict], fieldnames: list[str] | None = None) -> bytes:
    buf = io.StringIO()
    if not rows:
        writer = csv.writer(buf)
        if fieldnames:
            writer.writerow(fieldnames)
        return buf.getvalue().encode("utf-8")
    cols = fieldnames or list(rows[0].keys())
    dict_writer = csv.DictWriter(buf, fieldnames=cols)
    dict_writer.writeheader()
    for row in rows:
        dict_writer.writerow({k: row.get(k, "") for k in cols})
    return buf.getvalue().encode("utf-8")
