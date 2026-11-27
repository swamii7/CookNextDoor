from pathlib import Path
from xml.sax.saxutils import escape

import pymupdf as fitz
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether


ROOT = Path(__file__).resolve().parent
OUT = ROOT / "Cook_Next_Door_Marketing_and_US_Growth_Plan.pdf"
FONTS = Path("/usr/share/fonts/truetype/dejavu")
for name, file in [
    ("Body", "DejaVuSans.ttf"),
    ("BodyBold", "DejaVuSans-Bold.ttf"),
    ("Display", "DejaVuSerif-Bold.ttf"),
]:
    pdfmetrics.registerFont(TTFont(name, str(FONTS / file)))
pdfmetrics.registerFontFamily("Body", normal="Body", bold="BodyBold", italic="Body", boldItalic="BodyBold")

INK = colors.HexColor("#2A2420")
MUTED = colors.HexColor("#6C665F")
RUST = colors.HexColor("#B23A2E")
CREAM = colors.HexColor("#FAF3E7")
LINE = colors.HexColor("#E3DACE")
GREEN = colors.HexColor("#2E6446")

STYLES = {
    "body": ParagraphStyle("body", fontName="Body", fontSize=9.2, leading=13, textColor=INK, spaceAfter=6),
    "small": ParagraphStyle("small", fontName="Body", fontSize=8, leading=11.5, textColor=MUTED, spaceAfter=6),
    "h1": ParagraphStyle("h1", fontName="Display", fontSize=23, leading=28, textColor=INK, spaceAfter=11),
    "h2": ParagraphStyle("h2", fontName="BodyBold", fontSize=11, leading=14, textColor=RUST, spaceBefore=8, spaceAfter=5),
    "deck": ParagraphStyle("deck", fontName="Body", fontSize=10.5, leading=15, textColor=MUTED, spaceAfter=12),
    "eyebrow": ParagraphStyle("eyebrow", fontName="BodyBold", fontSize=8, leading=12, textColor=RUST, spaceAfter=9),
    "cell": ParagraphStyle("cell", fontName="Body", fontSize=8.4, leading=12, textColor=INK),
    "th": ParagraphStyle("th", fontName="BodyBold", fontSize=8.4, leading=12, textColor=colors.white),
    "quote": ParagraphStyle("quote", fontName="Display", fontSize=15, leading=22, textColor=INK, spaceAfter=6),
}
story = []


def p(text, style="body"):
    return Paragraph(text, STYLES[style])


def add(text, style="body"):
    story.append(p(text, style))


def h(text):
    add(text, "h2")


def bullet(label, text):
    add(f'<font color="#B23A2E">•</font> <b>{label}</b> {text}')


def box(title, text):
    t = Table([[p(title, "h2")], [p(text)]], colWidths=[492])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), CREAM),
        ("BOX", (0, 0), (-1, -1), 0.5, LINE),
        ("LEFTPADDING", (0, 0), (-1, -1), 12),
        ("RIGHTPADDING", (0, 0), (-1, -1), 12),
        ("TOPPADDING", (0, 0), (-1, 0), 4),
        ("BOTTOMPADDING", (0, -1), (-1, -1), 10),
    ]))
    story.extend([t, Spacer(1, 9)])


def table(headers, rows, widths):
    cells = [[p(escape(str(v)), "th") for v in headers]]
    cells += [[p(str(v), "cell") for v in row] for row in rows]
    t = Table(cells, colWidths=widths, repeatRows=1, hAlign="LEFT")
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), RUST),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, CREAM]),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 9),
        ("RIGHTPADDING", (0, 0), (-1, -1), 9),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("LINEBELOW", (0, 0), (-1, 0), 0.5, RUST),
    ]))
    story.extend([t, Spacer(1, 10)])


def page(num, title, deck):
    if story:
        story.append(PageBreak())
    add(f"MARKETING &amp; U.S. GROWTH  /  {num:02d}", "eyebrow")
    add(title, "h1")
    add(deck, "deck")


page(1, "Cook Next Door", "Product brief &amp; a practical 90-day U.S. growth plan")
story.append(Spacer(1, 16))
add("Homemade, nearby.", "quote")
add("Discover what your neighbors are cooking. Cook Next Door connects people with local home chefs for homemade meals, pickup and delivery where available, plus a Community Shelf for sharing extra food for free.")
story.append(Spacer(1, 12))
box("The growth priority", "Build a reliable local marketplace before buying national attention. Start with one compliant service area, recruit dependable chefs, win the first orders, then prove that customers return.")
h("What this document gives your marketer")
bullet("Product &amp; positioning:", "what exists today, who to target, and how to explain the brand.")
bullet("U.S. launch playbook:", "market selection, chef recruitment, trust, partnerships, content and paid acquisition.")
bullet("Execution plan:", "a 90-day schedule, an illustrative $3,000 monthly test budget, measurement rules and expansion gates.")
bullet("Guardrails:", "food-business restrictions, truthful advertising, privacy and launch readiness.")
h("Website")
add('<link href="https://CookNextDoor.replit.app" color="#B23A2E">https://CookNextDoor.replit.app</link>')
h("How to use this brief")
add("Share with the marketing lead and launch operator. Approve the service area, compliant seller model, budget and campaign claims before spending. All proposed targets, budgets and channels are planning assumptions—not forecasts, industry benchmarks or existing performance.")
add("Prepared October 1, 2026. Product facts reflect the project brief and last verified publishing status. Public sources support the regulatory guidance; this is not legal advice or a 50-state legal review.", "small")

page(2, "Product &amp; brand essentials", "A home-chef marketplace with a separate free food-sharing experience.")
table(["Available capability", "Customer value"], [
    ["Discovery, search, cuisine filters and map/list views", "Explore dishes and nearby cooks without requiring sign-in."],
    ["Dish details, chef profiles and persistent cart", "Understand the meal and prepare an order."],
    ["Checkout and Stripe payments", "Place pickup or delivery orders where supported and legally permitted."],
    ["Order history, progress, delivery and refund status", "Follow an order and see updates when fulfillment has a problem."],
    ["Accounts and in-app notifications", "Manage a profile and view account-specific updates."],
    ["Community Shelf", "Browse free food shares; signed-in neighbors can post and manage their shares."],
    ["Chef application pathway and neighborhood waitlist", "Express interest in selling, or request service where it is not yet available."],
], [228, 264])
add("<b>Privacy and access:</b> public maps use approximate locations. Browsing, cart, checkout and anonymous order tracking do not require an account. In-app notifications should not be marketed as phone push notifications unless separately verified.", "small")
h("Approved starting message")
add("“Homemade meals from local cooks, with the convenience of online ordering.”")
add("<b>Voice:</b> warm, welcoming, practical and food-focused. Use <b>Cook Next Door</b> as three words. Prioritize actual dishes, real chefs and clear ordering windows.")
box("Availability must be stated accurately", "The website was confirmed publicly published. The iPhone customer app is built, but its latest reported App Store publishing attempt failed. Confirm a successful upload and tester access before promoting TestFlight; confirm public release before using App Store download claims.")
add("<b>Not confirmed as live marketing tools:</b> automated email/SMS campaigns, referral credits, marketing attribution, subscriptions, loyalty campaigns or city landing pages. These are recommendations in this plan and need implementation or operational setup first.", "small")

page(3, "Choose a focused U.S. launch", "Grow neighborhood by neighborhood. A city name alone does not establish a legal or commercially viable launch area.")
h("1. Apply a legal feasibility gate first")
add("Identify the state, county, city, seller permit category and permitted food types. Confirm the exact pickup/delivery model with the relevant regulator and qualified counsel. If the intended model is not permitted, use an appropriate licensed kitchen/seller model or select another area. See page 4.")
h("2. Compare three candidate neighborhoods")
table(["Selection factor", "Weight", "Evidence to collect"], [
    ["Launch-ready chef supply", "30%", "Interview 15–20 prospects; confirm approved status, capacity and weekly availability."],
    ["Customer demand", "25%", "Interview 20–30 local residents; gather ZIP-level waitlist interest and meal preferences."],
    ["Fulfillment practicality", "20%", "Measure actual pickup/delivery time, cost and legally available options."],
    ["Founder and partner access", "15%", "Identify local operators, apartment/community partners and permission to promote."],
    ["Repeat-order potential", "10%", "Find recurring dinner needs and test willingness to pay the full checkout total."],
], [160, 48, 284])
add("Suggested scoring: rate each factor 1–5, multiply by its weight and compare. Legal feasibility is pass/fail, not a score that strong demand can offset. Weights are planning choices, not research findings.", "small")
h("3. Start with one contiguous service area")
add("Use roughly 2–3 neighboring ZIP codes as an initial hypothesis; set the final boundary from chef capacity, lawful fulfillment and travel time. Pause ads outside it. Route unsupported areas to a waitlist rather than implying they can order.")
h("Prioritize needs, not broad demographic assumptions")
bullet("Weeknight convenience:", "busy households seeking a clear meal, price and pickup/delivery window.")
bullet("Cuisine discovery:", "people seeking particular dishes or regional cooking; validate demand through interviews, not assumptions about ethnicity.")
bullet("Local connection:", "customers motivated by chef stories and community participation.")
box("Do not mistake demo data for a launch market", "Neighborhoods, dishes, chefs and ratings visible in a demo do not establish real supply. Confirm every seller and available menu before choosing or advertising the first U.S. market.")

page(4, "Trust &amp; operating readiness", "Compliance is a launch requirement—not something marketing can resolve with a disclaimer.")
h("Important U.S. distinctions")
bullet("Minnesota example [1]:", "the cottage-food exemption covers qualifying non-potentially hazardous foods. It is not general authorization to sell hot cooked meals. Current MDA guidance also requires the producer or an employee to be physically present for sale/delivery of human cottage foods. Confirm the correct license for the actual menu and fulfillment model.")
bullet("California example [2–4]:", "MEHKOs need a participating local jurisdiction and the applicable permit. Platforms advertising MEHKOs have state intermediary-registration and disclosure duties. Third-party delivery is generally prohibited, with a limited disability-related exception and associated requirements. A courier integration does not override these rules.")
add("These examples are not recommended launch jurisdictions. Rules differ elsewhere; confirm current requirements locally before onboarding or promotion.", "small")
h("Launch checklist — owner: founder / operations")
table(["Area", "Required confirmation before promotion"], [
    ["Seller eligibility", "Permit/license or valid exemption for each menu; relevant training, inspections, capacity limits and renewal dates."],
    ["Food information", "Accurate ingredients/allergen information, handling instructions and required labels; no unsupported allergy-free claims."],
    ["Customer protection", "Published fees, support contact, cancellation/refund policy and a food-safety complaint/escalation procedure."],
    ["Business setup", "Insurance review, payment/payout readiness, applicable tax responsibilities, seller agreements and local zoning rules."],
    ["Fulfillment", "Allowed delivery provider/model, packaging and temperature controls, real service boundary and achievable windows."],
], [117, 375])
h("What marketing must never imply")
add("Do not claim every chef is certified, inspected or legally approved merely because a profile has a badge. Define and substantiate any verification label. Avoid guaranteed earnings, health benefits, nationwide availability, instant delivery or universal low-price claims.")
add("<b>Community Shelf:</b> distinguish free sharing from paid meals. Keep its safety notice visible; food is shared by neighbors and is not inspected by Cook Next Door. Have a moderation and complaint process. Free sharing should not be treated as exempt from all safety obligations.", "small")

page(5, "Build supply, then win customers", "The first campaign needs dependable menus—not just a list of registered chefs.")
h("Chef recruitment: a four-week operating plan")
bullet("Week 1 — prospect:", "build a list of 25–40 local cooks or licensed small food businesses compatible with the chosen seller model. Use referrals, culinary networks and permitted community outreach; do not scrape private group contacts.")
bullet("Week 2 — qualify:", "interview 15–20 prospects about permits, capacity, menu economics, scheduling, food handling and pickup/delivery. Offer onboarding help, not promised earnings.")
bullet("Week 3 — activate:", "aim for 5–8 launch-ready chefs as a pilot goal. Help each prepare 2–3 real listings with permission-approved photos, portions, price and available windows. Avoid duplicate menus with little customer choice.")
bullet("Week 4 — rehearse:", "run small, real fulfillment trials under the approved operating model. Confirm payment, order acceptance, support and customer communication before increasing demand.")
h("Customer acquisition: recommended order of effort")
table(["Channel", "Concrete action", "Success measure"], [
    ["Chef-led sharing", "Give each chef a ready-to-share dish post and a tagged menu link.", "First completed orders and 30-day repeats by chef/channel."],
    ["Local partnerships", "Secure 3–5 permitted placements with apartment managers, community groups or neighborhood organizations.", "Completed orders per placement; not flyer scans alone."],
    ["Local creators", "Test 3–5 creators with a genuinely local audience; commission a real tasting and honest video.", "Cost per new fulfilled customer; clear sponsorship disclosure."],
    ["Neighborhood groups", "Ask administrators before posting actual menus and service windows; follow Facebook/Nextdoor/group rules.", "Qualified visits, orders and complaints/spam feedback."],
    ["Paid social and search", "Run small location-limited tests only after inventory, conversion tracking and checkout are ready.", "Customer acquisition cost and repeat contribution."],
], [98, 268, 126])
add("For tastings or food sampling, obtain venue permission and any required permits. Do not position California MEHKOs as catering businesses. Paid/gifted creator relationships must be disclosed [2, 5].", "small")

page(6, "Content that converts &amp; retains", "Sell a specific meal first. Build a repeat ordering habit second.")
h("Repeatable weekly content schedule")
table(["When", "Creative", "Call to action"], [
    ["Monday", "Short chef introduction: real person, signature dish, neighborhood.", "Explore this week's menu."],
    ["Wednesday", "Close-up dish video with portion, accurate price, ordering cutoff and availability.", "See the dish and full checkout total."],
    ["Friday", "Available weekend dishes or a genuine customer story with permission.", "Order for the available window."],
    ["Weekend", "Community Shelf explainer or a permitted local event recap.", "Browse free shares / join the local waitlist."],
], [77, 292, 123])
add("Use 15–30 second vertical videos, captions and actual product photography. Show food preparation only with consent and appropriate safety practices. Replace every template field before posting; do not invent scarcity, reviews or discounts.", "small")
h("Sample copy for a live, approved neighborhood")
box("Customer post", "“What's cooking in [Neighborhood]? Explore [Dish] by [Chef] on Cook Next Door. Available [Day / Window] for [permitted fulfillment method]. View the menu, portions and full price before ordering. [Tagged link]”")
add("<b>Chef recruitment:</b> “Cook for your neighborhood. Apply to join Cook Next Door. We'll review your menu, availability and local eligibility requirements before you start selling.”")
h("Suggested repeat-order sequence — setup required")
bullet("After fulfillment:", "resolve problems first; invite honest feedback from all customers, not just happy ones. Do not pay for positive reviews [6].")
bullet("Next menu window:", "send one relevant menu update to customers who chose marketing communications. Do not assume an order email or phone number is marketing consent.")
bullet("After a second successful order:", "test a referral invitation. If credits are introduced, approve economics and terms, implement tracking and award only after a qualifying fulfilled order; exclude fraud and self-referrals.")
bullet("If inactive for 2–3 weeks:", "test one relevant win-back message, then reduce frequency rather than repeatedly sending discounts.")
add("Email automation, referral rewards and marketing push/SMS are proposals, not confirmed app features. Use consent-aware tooling; commercial email needs truthful headers, a postal address and a working opt-out [7]. Obtain specific compliance advice before SMS marketing.", "small")

page(7, "90-day execution roadmap", "Treat timelines as conditional on compliance and operational readiness—not deadlines to bypass them.")
table(["Phase", "Actions & ownership", "Exit condition / evidence"], [
    ["Days 1–14\nValidate", "<b>Founder / operations:</b> choose lawful seller model; compare areas; confirm real menu supply and support policies.<br/><b>Marketing:</b> 20–30 resident interviews, brand kit, account setup, baseline metrics.<br/><b>Engineering:</b> confirm production checkout and reporting.", "Written launch requirements; 3 candidate areas scored; a chosen service boundary; analytics events and channel tags tested."],
    ["Days 15–30\nControlled pilot", "<b>Operations:</b> onboard the first 5–8 eligible chefs and rehearse fulfillment.<br/><b>Marketing:</b> recruit 3–5 partners, publish real menu content and invite a small local cohort.", "Working menu inventory, successful real orders, usable support process. Suggested learning goal: 25–50 fulfilled pilot orders—not a promise."],
    ["Days 31–60\nAcquisition tests", "<b>Marketing:</b> run chef/partner links, creator trials and a limited paid test. Review costs weekly.<br/><b>Operations:</b> monitor stock, late orders, complaints and repeat availability.", "Identify channels producing paying customers, not merely installs. Build a first 30-day repeat cohort; fix major checkout or fulfillment problems before scaling."],
    ["Days 61–90\nRetain & decide", "<b>Marketing:</b> focus spend on repeat-producing channels; run consented menu updates.<br/><b>Founder:</b> compare actual contribution with acquisition cost; decide whether to deepen or expand.", "Assess completed-order quality, cohort repeat rate and acquisition payback. Expand only if supply and economics are repeatable; otherwise remain local and improve."],
], [88, 247, 157])
h("Weekly review: one shared scorecard")
add("<b>Monday:</b> available chefs/dishes and capacity for the week. <b>Wednesday:</b> creative and channel results. <b>Friday:</b> fulfilled orders, failed deliveries, refunds, support themes and customer repeat behavior.")
h("Suggested expansion gates")
add("Use the following as internal pilot thresholds, not industry benchmarks: at least 95% fulfillment of paid orders due in the review period; at least 25% 30-day repeat among customers whose first order was at least 30 days ago; and observed acquisition payback within the chosen 90-day window. Start with at least 50 eligible first-time buyers for a directional retention read and show the denominator.")
add("Meet operational gates for several consecutive weeks and evaluate only mature retention cohorts. Small samples are uncertain. Safety incidents or unresolved regulatory issues override any growth target.", "small")

page(8, "Budget &amp; measurement", "An illustrative single-neighborhood test budget—not approved spending or a forecast.")
table(["Monthly test allocation", "USD", "Purpose"], [
    ["Local paid social / search", "$1,000", "Small, geographically limited acquisition experiments."],
    ["Local creators", "$500", "A few real-food content tests; confirm usage rights."],
    ["Dish photography / content", "$400", "Reusable authentic chef and menu assets."],
    ["Community partnerships / sampling", "$400", "Permission-based local promotion; compliant events only."],
    ["Approved customer incentives", "$300", "Capped tests only after redemption tracking works."],
    ["Measurement / email tools", "$150", "Consent-aware communication and reporting."],
    ["Contingency", "$250", "Reserve for the strongest validated test or unexpected needs."],
    ["TOTAL", "$3,000", "At this pace, 90 days would total $9,000; release funds in stages."],
], [228, 52, 212])
add("Excludes salaries, chef payouts, normal food/packaging costs, delivery subsidies, legal/permit/insurance costs, engineering and platform fees. Incentives are a reserve, not an existing offer. If funds are tight, reduce paid media first and prioritize chef supply and direct partnerships.", "small")
h("Measure customers and contribution, not just downloads")
add("<b>Acquisition funnel:</b> qualified service-area visit → dish view → cart → checkout → paid order → fulfilled order → repeat order. Instrument these before paid campaigns; use consistent UTM tags and partner identifiers.")
add("<b>CAC:</b> attributable acquisition spend ÷ new customers with a first fulfilled paid order. Report media-only CAC and fully loaded CAC separately; include creators, incentives and allocated labor in the latter.")
add("<b>30-day repeat:</b> customers who place another fulfilled order within 30 days ÷ first-order customers with a complete 30-day observation window. Separate new cohorts, organic and paid channels.")
add("<b>Order contribution:</b> platform fees/commission retained minus payment fees, platform-funded discounts, delivery subsidies, refund losses and variable support costs. Gross order value is not platform revenue.")
box("Example only: set a spending ceiling from actual economics", "If contribution is $4 per fulfilled order and a customer completes 3 orders in 90 days, the contribution available before acquisition is $12. A $12 CAC would only break even before fixed costs; target lower with a safety margin. These figures are assumptions, not Cook Next Door's fees or results.")

page(9, "Marketing handoff &amp; test rules", "A practical work list for the marketer, with clear boundaries for the product team.")
h("First-week deliverables")
bullet("Launch brief:", "one approved service boundary, audiences, real menu inventory, fulfillment options and one primary action: “Explore nearby meals.”")
bullet("Asset folder:", "logo/brand name, approved colors, permission-cleared chef portraits and dish photos, accurate price/portion facts and real app screenshots without personal information.")
bullet("Channel setup:", "consistent social profiles, ownership through company-managed access, a publishing calendar and approved tagged links. Do not share passwords in the handoff.")
bullet("Campaign pack:", "three chef stories, six dish creatives, two ordering explainers, a chef recruitment post and a separate Community Shelf explainer.")
bullet("Reporting:", "a weekly spreadsheet/dashboard with spend, first fulfilled customers, repeat orders, refunds and contribution by source.")
h("Three prioritized experiments")
table(["Hypothesis", "Test", "Decision rule"], [
    ["Food-first creative drives more purchases than app screenshots.", "Compare two creatives in the same service area, time window and budget.", "Choose by fulfilled-customer CAC and repeat quality; clicks alone cannot select a winner."],
    ["Trusted neighborhood partners bring higher-quality customers.", "Compare tagged chef/partner traffic with paid traffic.", "Compare equal-age customer cohorts and include partner incentives/content cost."],
    ["Relevant menu reminders improve repeat orders.", "Where volume allows, compare consented recipients with a small holdout group.", "Measure incremental fulfilled repeat orders and opt-outs, not email opens alone."],
], [156, 165, 171])
add("<b>Illustrative stop rule:</b> if a channel spends twice the approved target CAC with no first fulfilled order, pause to inspect attribution, inventory, checkout and creative. This is a loss-control rule, not proof the channel cannot work. Avoid splitting a small budget across many audiences.", "small")
h("Dependencies the marketer must flag, not promise")
add("Ask engineering/operations for missing conversion tracking, usable local landing pages, consent capture, referral redemption or campaign tooling. Do not advertise these as existing features. Promote the website while iOS publishing is unresolved; add store badges and app campaigns only after the relevant release is actually available.")
add("<b>Expansion playbook:</b> take the same chef-onboarding, content, support and measurement process into one adjacent area at a time. Do not buy broad U.S. app-install campaigns before local repeat economics are demonstrated.", "small")

page(10, "Sources &amp; approval checklist", "Primary references for the regulatory and marketing guardrails in this plan.")
sources = [
    ("1", "Minnesota Department of Agriculture — Cottage Food Producer Registration",
     "https://www.mda.state.mn.us/food-feed/cottage-food-producer-registration",
     "Allowed foods, registration, labeling and producer/employee delivery rules. The page also describes future changes effective August 1, 2027; do not treat future rules as current."),
    ("2", "California Department of Public Health — IFSI General Requirements",
     "https://www.cdph.ca.gov/Programs/CEH/DFDCS/CDPH%20Document%20Library/FDB/FoodSafetyProgram/RetailFood/Internet%20Food%20Service%20Intermediary%20General%20Requirements.pdf",
     "Intermediary registration, disclosures, permit information, local authorization and complaint responsibilities. Read with current law and local requirements."),
    ("3", "California Health and Safety Code §113825 — MEHKO definition",
     "https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=HSC&sectionNum=113825",
     "Defines the home-kitchen model and operating limits; distinct from cottage-food and catering operations."),
    ("4", "California Health and Safety Code §114367.5 — delivery",
     "https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=HSC&sectionNum=114367.5",
     "Restricts third-party MEHKO delivery; specifies a limited disability-related exception and required records/notices."),
    ("5", "FTC — Disclosures 101 for Social Media Influencers",
     "https://www.ftc.gov/business-guidance/resources/disclosures-101-social-media-influencers",
     "Disclose paid, gifted and other material relationships clearly in the endorsement."),
    ("6", "FTC — Consumer Reviews and Testimonials Rule: Questions and Answers",
     "https://www.ftc.gov/business-guidance/resources/consumer-reviews-testimonials-rule-questions-answers",
     "Do not fabricate reviews or condition incentives on positive or negative sentiment."),
    ("7", "FTC — CAN-SPAM Act: A Compliance Guide for Business",
     "https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business",
     "Commercial email rules, sender identity, postal address and opt-out requirements."),
]
for n, title, url, detail in sources:
    add(f'<b>[{n}] {escape(title)}</b><br/>{escape(detail)} '
        f'<link href="{escape(url)}" color="#B23A2E">Open official source</link>', "small")
h("Approve before the first campaign")
add("□ Legal seller/food/delivery model and launch boundary<br/>"
    "□ Real chef inventory, prices, capacity and photo permissions<br/>"
    "□ Payment, support, refund and safety-complaint readiness<br/>"
    "□ Honest claims, creator disclosures and marketing preferences<br/>"
    "□ Spending cap, attribution, reporting owner and stop rules<br/>"
    "□ Actual iOS availability before any store-download promotion")
add("Source pages were consulted for this brief. Laws and platform rules can change; verify applicability with local authorities and qualified counsel. Product feature descriptions come from the Cook Next Door project brief, not an external product audit. Growth goals and budget figures throughout are proposed test assumptions.", "small")


def decorate(canvas, doc):
    canvas.saveState()
    w, height = doc.pagesize
    canvas.setFillColor(RUST)
    canvas.rect(0, height - 8, w, 8, fill=1, stroke=0)
    canvas.setFont("BodyBold", 8)
    canvas.setFillColor(MUTED)
    canvas.drawString(60, height - 34, "COOK NEXT DOOR")
    canvas.setFont("Body", 8)
    canvas.drawRightString(w - 60, height - 34, "MARKETING BRIEF")
    canvas.setStrokeColor(LINE)
    canvas.line(60, 44, w - 60, 44)
    canvas.setFont("Body", 7.5)
    canvas.drawString(60, 29, "U.S. launch strategy • Planning assumptions, not performance claims")
    canvas.setFont("BodyBold", 8)
    canvas.drawRightString(w - 60, 29, f"{doc.page:02d}")
    canvas.restoreState()


doc = SimpleDocTemplate(
    str(OUT), pagesize=(612, 792), rightMargin=60, leftMargin=60,
    topMargin=56, bottomMargin=53,
    title="Cook Next Door — Marketing Brief & U.S. Growth Plan",
    author="Cook Next Door", subject="Product information and a practical 90-day U.S. user-growth plan",
)
doc.build(story, onFirstPage=decorate, onLaterPages=decorate)
pdf = fitz.open(OUT)
assert len(pdf) == 10, f"Expected 10 designed pages, got {len(pdf)}"
for i, sheet in enumerate(pdf):
    text = sheet.get_text()
    assert f"MARKETING & U.S. GROWTH / {i + 1:02d}" in " ".join(text.split()), f"Unexpected page break: {i+1}"
    assert len(text) > 600, f"Near-empty page {i+1}"
    for block in sheet.get_text("blocks"):
        assert block[2] <= 613 and block[3] <= 793, f"Out of bounds text: {i+1}"
    sheet.get_pixmap(matrix=fitz.Matrix(0.9, 0.9)).save(ROOT / f"brief_preview_{i+1:02d}.png")
from PIL import Image, ImageOps, ImageDraw
thumbs = []
for i in range(len(pdf)):
    image = Image.open(ROOT / f"brief_preview_{i+1:02d}.png").convert("RGB")
    image.thumbnail((306, 396))
    thumbs.append(image)
contact = Image.new("RGB", (5 * 326, 2 * 428), "#dedbd7")
for i, image in enumerate(thumbs):
    x, y = (i % 5) * 326 + 10, (i // 5) * 428 + 10
    contact.paste(image, (x, y))
contact.save(ROOT / "brief_contact_sheet.jpg", quality=90)
print(f"Created {OUT} | {len(pdf)} pages | {OUT.stat().st_size:,} bytes")
print("Text, pagination and page-bound checks passed.")