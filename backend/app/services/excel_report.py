from __future__ import annotations

from datetime import UTC, datetime
from io import BytesIO

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

from app.schemas.auth import ApartmentSummary
from app.schemas.common import ComplaintStatus
from app.schemas.complaints import ComplaintDetailResponse


def build_monthly_complaints_workbook(
    apartment: ApartmentSummary,
    month_str: str,
    complaints: list[ComplaintDetailResponse],
) -> bytes:
    """Build a formatted Excel (.xlsx) monthly maintenance report for an apartment."""
    wb = Workbook()

    navy_fill = PatternFill(start_color="14243A", end_color="14243A", fill_type="solid")
    teal_fill = PatternFill(start_color="087F82", end_color="087F82", fill_type="solid")
    sub_fill = PatternFill(start_color="F5F7FA", end_color="F5F7FA", fill_type="solid")
    header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    title_font = Font(name="Calibri", size=15, bold=True, color="14243A")
    section_font = Font(name="Calibri", size=11, bold=True, color="14243A")
    body_font = Font(name="Calibri", size=10, color="0F172A")
    thin_border = Border(
        left=Side(style="thin", color="E2E8F0"),
        right=Side(style="thin", color="E2E8F0"),
        top=Side(style="thin", color="E2E8F0"),
        bottom=Side(style="thin", color="E2E8F0"),
    )

    # Sheet 1: Monthly Summary
    ws_summary = wb.active
    ws_summary.title = "Monthly Summary"
    ws_summary["A1"] = f"CivicSolu Monthly Maintenance Report — {apartment.name}"
    ws_summary["A1"].font = title_font
    ws_summary["A2"] = f"Report Month: {month_str}"
    ws_summary["A2"].font = body_font
    ws_summary["A3"] = f"Generated (UTC): {datetime.now(UTC).strftime('%Y-%m-%d %H:%M:%S')}"
    ws_summary["A3"].font = body_font

    status_counts = {s: 0 for s in ComplaintStatus}
    cat_counts: dict[str, int] = {}
    durations_hours: list[float] = []
    ratings: list[int] = []

    for c in complaints:
        status_counts[c.status] += 1
        cat_counts[c.category_name] = cat_counts.get(c.category_name, 0) + 1
        if c.completed_at and c.created_at:
            durations_hours.append(max(0.0, (c.completed_at - c.created_at).total_seconds() / 3600.0))
        if c.feedback:
            ratings.append(c.feedback.rating)

    avg_hrs = round(sum(durations_hours) / len(durations_hours), 2) if durations_hours else None
    avg_rating = round(sum(ratings) / len(ratings), 2) if ratings else None

    ws_summary["A5"] = "Key Metrics"
    ws_summary["A5"].font = section_font
    metrics = [
        ("Total Complaints", len(complaints)),
        ("Pending", status_counts[ComplaintStatus.PENDING]),
        ("Accepted", status_counts[ComplaintStatus.ACCEPTED]),
        ("In Progress", status_counts[ComplaintStatus.IN_PROGRESS]),
        ("Completed", status_counts[ComplaintStatus.COMPLETED]),
        ("Avg Resolution Hours", avg_hrs if avg_hrs is not None else "N/A"),
        ("Avg Resident Rating (1-5)", avg_rating if avg_rating is not None else "N/A"),
    ]
    for idx, (label, val) in enumerate(metrics, start=6):
        c1 = ws_summary.cell(row=idx, column=1, value=label)
        c2 = ws_summary.cell(row=idx, column=2, value=val)
        c1.font = Font(name="Calibri", size=10, bold=True, color="14243A")
        c2.font = body_font
        c1.fill = sub_fill
        c1.border = thin_border
        c2.border = thin_border

    cat_start = 15
    ws_summary.cell(row=cat_start, column=1, value="Category Breakdown").font = section_font
    h1 = ws_summary.cell(row=cat_start + 1, column=1, value="Category")
    h2 = ws_summary.cell(row=cat_start + 1, column=2, value="Complaints")
    for cell in (h1, h2):
        cell.fill = teal_fill
        cell.font = header_font
        cell.border = thin_border

    if cat_counts:
        for offset, (cat_name, count) in enumerate(sorted(cat_counts.items()), start=cat_start + 2):
            c1 = ws_summary.cell(row=offset, column=1, value=cat_name)
            c2 = ws_summary.cell(row=offset, column=2, value=count)
            c1.font = body_font
            c2.font = body_font
            c1.border = thin_border
            c2.border = thin_border
    else:
        empty_cell = ws_summary.cell(row=cat_start + 2, column=1, value="No complaints recorded for this month.")
        empty_cell.font = body_font

    ws_summary.column_dimensions["A"].width = 32
    ws_summary.column_dimensions["B"].width = 22

    # Sheet 2: Detailed Complaints
    ws_list = wb.create_sheet(title="Complaints")
    headers = [
        "Complaint Code",
        "Title",
        "Category",
        "Priority",
        "Status",
        "Location",
        "Resident",
        "Unit",
        "Assigned Provider",
        "Submitted At (UTC)",
        "Accepted At (UTC)",
        "Started At (UTC)",
        "Completed At (UTC)",
        "Resolution Hours",
        "Completion Notes",
        "Resident Rating (1-5)",
        "Resident Feedback",
    ]
    for col_idx, heading in enumerate(headers, start=1):
        cell = ws_list.cell(row=1, column=col_idx, value=heading)
        cell.fill = navy_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="left", vertical="center")
        cell.border = thin_border

    ws_list.freeze_panes = "A2"

    def fmt_dt(dt: datetime | None) -> str:
        if not dt:
            return ""
        return dt.astimezone(UTC).strftime("%Y-%m-%d %H:%M")

    for row_idx, item in enumerate(complaints, start=2):
        res_hours: float | str = ""
        if item.completed_at and item.created_at:
            res_hours = round(max(0.0, (item.completed_at - item.created_at).total_seconds() / 3600.0), 2)

        values = [
            item.complaint_code,
            item.title,
            item.category_name,
            item.priority.value.title(),
            item.status.value.replace("_", " ").title(),
            item.location_label,
            item.resident_name or "",
            item.unit_number or "",
            item.assigned_provider_name or "Unassigned",
            fmt_dt(item.created_at),
            fmt_dt(item.accepted_at),
            fmt_dt(item.started_at),
            fmt_dt(item.completed_at),
            res_hours,
            item.completion_notes or "",
            item.feedback.rating if item.feedback else "",
            item.feedback.comment if item.feedback else "",
        ]
        for col_idx, val in enumerate(values, start=1):
            cell = ws_list.cell(row=row_idx, column=col_idx, value=val)
            cell.font = body_font
            cell.border = thin_border
            cell.alignment = Alignment(vertical="top", wrap_text=(col_idx in {2, 6, 15, 17}))

    for col_idx in range(1, len(headers) + 1):
        col_letter = get_column_letter(col_idx)
        max_len = max(
            (len(str(ws_list.cell(row=r, column=col_idx).value or "")) for r in range(1, len(complaints) + 2)),
            default=12,
        )
        ws_list.column_dimensions[col_letter].width = min(max(max_len + 4, 14), 42)

    buf = BytesIO()
    wb.save(buf)
    return buf.getvalue()
