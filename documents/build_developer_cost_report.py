"""Reproducible PDF export of the developer cost assessment; no app changes."""
from pathlib import Path
from xml.sax.saxutils import escape

import pymupdf as fitz
from PIL import Image, ImageDraw
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Table, TableStyle, Spacer, PageBreak

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "Cook_Next_Door_Developer_Cost_and_Scalability_Report.pdf"
FONT = Path("/usr/share/fonts/truetype/dejavu")
for name, filename in [("Report", "DejaVuSans.ttf"), ("ReportBold", "DejaVuSans-Bold.ttf"),
                       ("ReportTitle", "DejaVuSerif-Bold.ttf")]:
    pdfmetrics.registerFont(TTFont(name, str(FONT / filename)))
pdfmetrics.registerFontFamily("Report", normal="Report", bold="ReportBold",
                             italic="Report", boldItalic="ReportBold")
INK, BLUE, PALE, MUTED = [colors.HexColor(x) for x in
                        ["#202C39", "#254E70", "#EFF3F7", "#596774"]]
styles = {
    "body": ParagraphStyle("body", fontName="Report", fontSize=9.3, leading=14, textColor=INK, spaceAfter=8),
    "small": ParagraphStyle("small", fontName="Report", fontSize=8, leading=11.5, textColor=MUTED, spaceAfter=7),
    "title": ParagraphStyle("title", fontName="ReportTitle", fontSize=24, leading=30, textColor=INK, spaceAfter=12),
    "sub": ParagraphStyle("sub", fontName="ReportBold", fontSize=11, leading=15, textColor=BLUE, spaceBefore=10, spaceAfter=7),
    "label": ParagraphStyle("label", fontName="ReportBold", fontSize=8, leading=11, textColor=BLUE, spaceAfter=10),
    "cell": ParagraphStyle("cell", fontName="Report", fontSize=8.5, leading=12, textColor=INK),
    "head": ParagraphStyle("head", fontName="ReportBold", fontSize=8.4, leading=12, textColor=colors.white),
}
story = []

def p(text, style="body"):
    return Paragraph(text, styles[style])

def add(text, style="body"):
    story.append(p(text, style))

def page(number, title, subtitle):
    if story:
        story.append(PageBreak())
    add(f"DEVELOPER PLANNING REPORT  /  {number:02d}", "label")
    add(title, "title")
    add(subtitle)

def section(title, text):
    add(title, "sub")
    add(text)

def table(headers, rows, widths):
    content = [[p(escape(v), "head") for v in headers]]
    content += [[p(v, "cell") for v in row] for row in rows]
    t = Table(content, colWidths=widths, repeatRows=1, hAlign="LEFT")
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), BLUE),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [PALE, colors.white]),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
    ]))
    story.extend([t, Spacer(1, 10)])

page(1, "Cook Next Door", "Developer cost estimate, production-readiness gaps and scaling roadmap")
add("Prepared October 6, 2026 • All figures in USD", "small")
section("Executive assessment", "The app has an MVP foundation. It is not yet a verified million-customer operation. Improve the existing product rather than beginning with a wholesale rewrite.")
table(["Budget item", "Planning range"], [
    ["One-time production and scale-readiness engineering", "<b>$300,000–$1 million</b>"],
    ["Monthly infrastructure and technical services", "<b>$10,000–$40,000</b>"],
    ["Monthly engineering, QA and reliability team", "<b>$60,000–$180,000</b>"],
    ["Combined monthly technical operations", "<b>$70,000–$220,000</b>"],
], [300, 192])
section("Base-case workload", "<b>1 million registered customers; 100,000 monthly purchasing customers; 200,000 orders per month.</b> This is not a forecast and is not equivalent to one million monthly active buyers.")
section("Suggested budget anchor", "For initial planning only: approximately <b>$500,000</b> for the engineering programme and <b>$120,000/month</b> for technical operations at the base-case workload. Do not spend at this level before demand and measured capacity justify it.")
section("What the estimate excludes", "Payment processing, courier charges, chef payouts, tax remittances, marketing, customer-support staff, chef onboarding operations, legal advice, insurance and other nontechnical business costs.")
add("This report exports the prior developer assessment. It is not a fresh security audit, capacity test, legal opinion, binding vendor quote or fixed-price development proposal. Prices and task status must be rechecked before execution.", "small")

page(2, "Assumptions &amp; operating costs", "Customer activity and peak demand determine capacity—not registered account count alone.")
table(["Stage", "Orders / month", "Infrastructure / month", "Technical team / month"], [
    ["Controlled local pilot", "1,000–5,000", "$500–$2,500", "$10,000–$30,000"],
    ["Growing marketplace", "10,000–50,000", "$2,000–$10,000", "$25,000–$70,000"],
    ["Million-account base case", "200,000", "$10,000–$40,000", "$60,000–$180,000"],
], [133, 91, 134, 134])
add("Team costs assume experienced staff across a mix of cost locations. A U.S.-only senior team may cost substantially more. A founder-led pilot may spend less but concentrates workload and operational risk.", "small")
add("Base-case technical services", "sub")
table(["Category", "Monthly allowance"], [
    ["Web/API compute and background workers", "$2,000–$8,000"],
    ["Database, backups and recovery capacity", "$1,500–$6,000"],
    ["Image storage, delivery and bandwidth", "$500–$3,000"],
    ["Authentication", "$1,000–$8,000"],
    ["Maps and geocoding", "$500–$4,000"],
    ["Email, SMS and notification services", "$500–$4,000"],
    ["Monitoring, security and technical tools", "$1,000–$4,000"],
    ["Category subtotal / rounded budget with headroom", "$7,000–$37,000 /<br/><b>$10,000–$40,000</b>"],
], [325, 167])
add("These are allowances, not measured bills. Authentication depends on active-user pricing and contract terms; messaging depends on volume. Avoid counting overlapping vendor services twice. Dinner-time bursts, geography, image usage and service levels can materially change cost.", "small")

page(3, "Current product &amp; launch gaps", "Existing UI and integration code are useful foundations, not proof of a complete production process.")
section("Existing foundation", "Customer discovery, dish pages, chef profiles, cart, checkout/payment code, order status, persisted refund retry states, courier quotes/dispatch/webhooks, chef dashboard/menu/orders/earnings, accounts, notifications, Community Shelf, web and Expo mobile implementations.")
table(["Priority 1 area", "Required developer work / assessment"], [
    ["Production payments", "Verify live configuration and complete success/failure/refund/dispute flows. Live readiness remains unverified following the reported Stripe disconnection."],
    ["Chef payouts", "Seller onboarding and verification, payout schedules, failed payouts and statements. A complete automated flow was not established in the review."],
    ["Financial ledger", "Separate chef liabilities, commissions, customer fees, courier charges, tips, refunds and taxes. Audit existing accounting; add missing ledger capabilities."],
    ["Reconciliation", "Match orders to processor charges, refunds and payouts; surface exceptions. Completeness has not been established."],
    ["Reliable order creation", "Verify duplicate protection, safe retries, stock reservations and concurrent purchases end to end. Existing safeguards need validation."],
    ["Delivery completion", "Courier cancellation, phone/address validity, delivery failures and customer-visible updates. Existing follow-up work covers parts of this scope."],
    ["Admin and security", "Role-based support/refund/suspension tools, audit history, dependency remediation, reliable type checks and access-control tests."],
], [130, 362])
add("An earnings screen is not a reconciled payout system. App Store availability, seller eligibility and operational support coverage also remain to be verified. Review current project tasks before implementing any item; do not duplicate security, courier or type-check work.", "small")

page(4, "Systems for dependable scale", "Priority 2: strengthen reliability and measure bottlenecks before introducing architectural complexity.")
table(["System", "Required outcome"], [
    ["Durable background jobs", "Critical jobs survive restarts, coordinate across workers and retry safely. Preserve existing persisted refund states; replace reliance on in-process timers with durable scheduling, failed-job inspection and alerts."],
    ["Database and API performance", "Measured query performance, suitable indexes, pagination, connection limits, geographic query efficiency and safe caching. Verify stock/payment consistency under concurrent load."],
    ["Observability", "Central errors, API latency/failure rates, payment/refund/courier/payout alerts, exception dashboards and actionable on-call runbooks."],
    ["Recovery", "Automated backups, suitable point-in-time recovery, explicit recovery objectives, demonstrated restores and safe schema migrations."],
    ["Testing and releases", "Separate staging, automated critical journeys, peak-load and stock-contention tests, duplicate/out-of-order webhook tests, controlled releases and rollback procedures."],
    ["Abuse protection", "Rate limits, account/promotion abuse controls, suspicious-order detection, least-privilege staff access and audited administrative actions."],
    ["Privacy", "Account data export/deletion, retention policies, notification preferences and access controls for customer and chef information."],
], [145, 347])
section("Recommended starting architecture", "<b>Web/mobile → API → PostgreSQL</b>, with durable workers, selective shared caching, object storage/image delivery, monitoring and a staging/release pipeline.")
add("Do not add Kubernetes, many microservices, replicas or multiple regions simply because the target is one million users. Add complexity only when measured bottlenecks, availability needs or geographic requirements justify it.", "small")

page(5, "Complete marketplace workflows", "Priority 3: make customer, chef and operations journeys complete. Audit partial implementations before rebuilding them.")
table(["Audience", "Capabilities to introduce or complete"], [
    ["Customers", "Reliable order notifications and courier progress; favorites and quick reorder; reviews tied to fulfilled orders; support/refund requests; notification preferences; account export/deletion."],
    ["Chefs", "Availability and preparation capacity; acceptance deadlines; document submission and expiry reminders; payout statements; dispute visibility; reporting based on reconciled transactions."],
    ["Operations", "Service-area controls; chef approval/suspension; food-safety escalation; Community Shelf moderation; refund and courier exception queues; audited staff actions."],
], [110, 382])
section("Later—not launch blockers", "Referral programmes, loyalty rewards, subscriptions, personalized recommendations, advanced demand forecasting and customer–chef chat. Prioritize these only after reliable ordering, payouts and support.")
section("Food-selling and delivery eligibility", "Requirements vary by state and locality. Cottage-food permission does not automatically allow hot meals; a courier integration does not establish legal permission to deliver a seller’s food. Obtain qualified, market-specific advice and enforce the resulting eligibility rules.")
section("Launch gates outside code", "Confirm lawful sellers and real supply, payment-provider onboarding, courier production access, app-store availability, insurance, support staffing and incident ownership. These depend on operations and external providers, not just developers.")
section("Avoid duplicate work", "The existing project already tracks courier progress, customer/chef phone handling, post-dispatch cancellation, failed-delivery refund visibility, type-check repair, security remediation and capacity/cost validation. Reconcile their current state before estimating implementation.")

page(6, "Engineering investment &amp; team", "A programme budget for hardening the existing product—not a quote to rebuild everything.")
table(["Workstream", "Estimated cost"], [
    ["Payments, payouts, ledger and reconciliation", "$60,000–$160,000"],
    ["Ordering, stock and delivery reliability", "$40,000–$110,000"],
    ["Infrastructure, durable jobs, monitoring and recovery", "$50,000–$140,000"],
    ["Chef, customer and operations workflows", "$50,000–$140,000"],
    ["QA, load testing, security and release preparation", "$40,000–$120,000"],
    ["Engineering subtotal", "<b>$240,000–$670,000</b>"],
    ["Programme allowance with coordination and contingency", "<b>$300,000–$1 million</b>"],
], [325, 167])
add("Workstreams overlap: these are budget allocations, not independent vendor quotes. Initial programme staffing and ongoing maintenance should not be added twice when the same people perform both.", "small")
section("Suggested delivery team", "Two backend engineers, one web engineer, one mobile engineer, one QA/automation engineer, shared reliability/infrastructure support, and product/design support.")
section("Timeline", "Allow approximately <b>4–8 months</b>, subject to audit findings, staffing and provider approvals. Legal approval, payment onboarding, courier access and app-store review are external dependencies; staffing cannot guarantee their timing.")
section("Pilot versus scale programme", "A deliberately constrained local-pilot hardening effort could cost <b>$40,000–$120,000</b>. That does not establish million-customer readiness. At the base-case scale, allow a <b>5–9-person technical team or equivalent coverage</b>, including QA and reliability responsibilities.")

page(7, "Transaction costs &amp; cash flow", "These charges are additional to the technical operating budget. Customer fees may recover them, but they still require cash-flow management.")
section("Illustrative payment processing", "Assume <b>200,000 orders/month</b> and a <b>$25 average card charge</b>: $5 million processed. At Stripe’s published standard U.S. domestic-card rate of <b>2.9% + $0.30</b>:")
table(["Calculation", "Monthly amount"], [
    ["$5,000,000 × 2.9%", "$145,000"],
    ["200,000 × $0.30", "$60,000"],
    ["Illustrative processing total", "<b>$205,000</b>"],
], [325, 167])
add("The $25 is the assumed total amount charged, not necessarily food subtotal. Marketplace/payout fees, disputes and other services may add costs. International cards differ; negotiated rates may reduce cost. Chef payouts and tax remittances are separate liabilities.", "small")
section("Illustrative courier charges", "At <b>40% delivery usage</b>, 200,000 orders produce 80,000 deliveries/month. DoorDash’s cited Drive terms list a $9.75 base rate within five miles, with a conditional $2.75 discount when customer tipping is enabled and 100% of the tip is passed to DoorDash for the Dasher.")
table(["Delivery assumption", "Monthly courier charges"], [
    ["80,000 × $7.00 (conditional discounted base)", "$560,000"],
    ["80,000 × $9.75 (standard base)", "$780,000"],
], [325, 167])
add("Extra-distance, return-delivery and other exception charges are excluded. Availability, contractual terms and seller delivery eligibility must be confirmed.", "small")
section("Critical pricing safeguard", "The app includes a <b>$2.50 fallback delivery fee</b> and a live-quote path. Do not silently charge $2.50 for a real courier delivery costing $7 or more. Enforce valid production quotes or an explicitly budgeted subsidy.")
add("Do not treat customer fees, taxes, tips or chef balances as unrestricted platform revenue. Model settlement timing, refunds, chargebacks and provider reserves separately.", "small")

page(8, "Roadmap, decisions &amp; sources", "Expand only after reliable operations and measured unit economics support the next stage.")
table(["Sequence", "Evidence required"], [
    ["1. Close launch gaps", "Verified payments/payouts, reconciled orders, lawful seller model, security and delivery exception handling."],
    ["2. Run a local pilot", "Real fulfilled orders, repeat customers, measured cost per order and manageable support demand."],
    ["3. Prove reliability", "Durable jobs, stock-contention and retry tests, actionable alerts and successful recovery drills."],
    ["4. Validate capacity", "Staging tests for browse/search bursts, dinner-time checkout, webhook retries and interruptions during order processing."],
    ["5. Expand geography", "Measured capacity headroom, reliable chef density, staffing coverage and sustainable contribution per order."],
], [140, 352])
section("Recommended next deliverable", "Use the existing proposed capacity-and-cost validation work to produce an editable assumptions model and staging-only benchmark report. No production load tests, real charges, courier dispatch or provider spending are authorized by this document.")
add("Pricing references", "sub")
for title, url in [
    ("Replit — Cloud pricing updates", "https://docs.replit.com/billing/aug-cloud-billing-updates"),
    ("Stripe — Payment pricing", "https://stripe.com/pricing"),
    ("Stripe — Connect pricing", "https://stripe.com/connect/pricing"),
    ("DoorDash — Drive pricing and payment", "https://developer.doordash.com/en-US/docs/drive/overview/pricing_payment/"),
]:
    add(f'<b>{escape(title)}</b><br/><link href="{url}" color="#254E70">{escape(url)}</link>', "small")
section("How to use this report", "Use the ranges for preliminary budgeting, not purchasing commitments. Confirm activity assumptions, inspect current implementation and task status, measure capacity, obtain current vendor quotes and agree on acceptance criteria before approving the engineering budget.")
add("Provenance: exported from the October 6, 2026 developer assessment and its prior official-source research. No new performance measurements were taken for this PDF. Infrastructure allowances are estimates, not a Replit or other vendor quotation.", "small")

def decorate(canvas, doc):
    canvas.saveState()
    canvas.setFillColor(BLUE)
    canvas.rect(0, 784, 612, 8, fill=1, stroke=0)
    canvas.setFillColor(MUTED)
    canvas.setFont("ReportBold", 8)
    canvas.drawString(60, 758, "COOK NEXT DOOR")
    canvas.drawRightString(552, 758, "COST & SCALABILITY")
    canvas.setStrokeColor(colors.HexColor("#D8E0E8"))
    canvas.line(60, 43, 552, 43)
    canvas.setFont("Report", 7)
    canvas.drawString(60, 29, "USD planning estimates • Not a capacity certification or vendor quote")
    canvas.drawRightString(552, 29, f"{doc.page:02d}")
    canvas.restoreState()

SimpleDocTemplate(str(OUT), pagesize=(612, 792), rightMargin=60, leftMargin=60,
                  topMargin=57, bottomMargin=56,
                  title="Cook Next Door — Developer Cost and Scalability Report",
                  author="Cook Next Door").build(story, onFirstPage=decorate, onLaterPages=decorate)
pdf = fitz.open(OUT)
assert len(pdf) == 8, f"Expected 8 pages, got {len(pdf)}"
text = ""
thumbs = []
for i, sheet in enumerate(pdf):
    page_text = sheet.get_text()
    text += page_text
    assert f"DEVELOPER PLANNING REPORT / {i + 1:02d}" in " ".join(page_text.split())
    assert len(page_text) > 700
    for block in sheet.get_text("blocks"):
        assert 0 <= block[0] <= block[2] <= 612 and 0 <= block[1] <= block[3] <= 792
    image_path = ROOT / f"developer_report_page_{i+1:02d}.png"
    sheet.get_pixmap(matrix=fitz.Matrix(1.25, 1.25)).save(image_path)
    im = Image.open(image_path).convert("RGB")
    im.thumbnail((306, 396))
    thumbs.append(im)
for required in ["$205,000", "$560,000", "$780,000", "$70,000–$220,000", "100,000", "200,000"]:
    assert required in text, required
contact = Image.new("RGB", (4 * 326, 2 * 420), "#dce1e6")
for i, im in enumerate(thumbs):
    contact.paste(im, ((i % 4) * 326 + 10, (i // 4) * 420 + 10))
contact.save(ROOT / "developer_report_contact_sheet.jpg", quality=90)
print(f"Verified {len(pdf)} pages: {OUT}")
