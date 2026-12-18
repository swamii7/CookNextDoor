"""Builds the chef pre-registration flyer (self-contained HTML) from brand assets.
Render with: chromium --headless --print-to-pdf / --screenshot (see README in chat)."""
import base64, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
PUB = ROOT / "artifacts/cooknextdoor/public"
OUT = pathlib.Path(__file__).resolve().parent


def data_uri(path: pathlib.Path, mime: str) -> str:
    return f"data:{mime};base64,{base64.b64encode(path.read_bytes()).decode()}"


logo = data_uri(PUB / "brand-logo.png", "image/png")
photos = [data_uri(PUB / f"images/{n}.jpg", "image/jpeg") for n in ("india-poha", "india-pav-bhaji", "india-idli-sambar")]
qr = pathlib.Path("/tmp/qr.svg").read_text()

def li(xs): return "".join(f"<li>{x}</li>" for x in xs)


def render(t):
  return f"""<!doctype html>
<html lang="{t["lang"]}"><head><meta charset="utf-8">
<title>{t["title"]}</title>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400..800;1,9..144,400..700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800{t["fonts"]}&display=swap" rel="stylesheet">
<style>
  @page {{ size: A4; margin: 0; }}
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  :root {{ --olive:#4A5427; --ivory:#FAF6EC; --clay:#B4532A; --cocoa:#2B211C; --soft:#6E6157; --pist:#E3EBCF; --sand:#D9B26A; --line:#E6DEC9; }}
  html, body {{ width: 210mm; height: 297mm; }}
  body {{ background: var(--ivory); color: var(--cocoa); font-family: 'Plus Jakarta Sans', sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }}
  .page {{ position: relative; width: 210mm; height: 297mm; overflow: hidden; padding: 13mm 14mm 0; display: flex; flex-direction: column; }}
  /* soft decorative shapes */
  .blob {{ position: absolute; border-radius: 50%; z-index: 0; }}
  .b1 {{ width: 120mm; height: 120mm; background: var(--pist); right: -38mm; top: -42mm; }}
  .b2 {{ width: 26mm; height: 26mm; border: 2.2mm solid var(--sand); right: 58mm; top: 40mm; opacity: .7; }}
  .page > *:not(.blob) {{ position: relative; z-index: 1; }}

  header {{ display: flex; align-items: center; justify-content: space-between; }}
  header img {{ width: 34mm; height: auto; }}
  .tag {{ background: var(--clay); color: #fff; font-weight: 800; font-size: 10.5pt; letter-spacing: .14em; text-transform: uppercase; padding: 2.6mm 5mm; border-radius: 99px; }}

  .eyebrow {{ margin-top: 7mm; font-weight: 700; color: var(--clay); letter-spacing: .16em; text-transform: uppercase; font-size: 11pt; }}
  h1 {{ font-family: 'Fraunces', Georgia, serif; color: var(--olive); font-weight: 700; font-size: 43pt; line-height: 1.02; letter-spacing: -.01em; margin-top: 3mm; }}
  h1 em {{ font-style: italic; font-weight: 600; color: var(--clay); }}
  .lede {{ margin-top: 5mm; font-size: 13.5pt; line-height: 1.45; max-width: 150mm; }}
  .lede b {{ color: var(--olive); }}

  .plates {{ display: flex; gap: 6mm; margin-top: 7mm; align-items: center; }}
  .plate {{ width: 50mm; height: 50mm; border-radius: 50%; overflow: hidden; border: 2.4mm solid #fff; box-shadow: 0 3mm 8mm rgba(43,33,28,.16); flex: none; }}
  .plate img {{ width: 100%; height: 100%; object-fit: cover; display: block; }}
  .plate:nth-child(2) {{ width: 56mm; height: 56mm; }}

  /* recipe card */
  .card {{ margin-top: 8mm; background: #FFFDF8; border: .4mm solid var(--line); border-radius: 5mm; padding: 8mm 8mm 8mm 9mm; display: grid; grid-template-columns: 1fr 58mm; gap: 8mm; box-shadow: 0 3mm 10mm rgba(43,33,28,.08); position: relative; }}
  .card::before {{ content: ""; position: absolute; left: 50%; top: -3.2mm; width: 30mm; height: 6.4mm; transform: translateX(-50%) rotate(-2deg); background: var(--sand); opacity: .85; border-radius: 1mm; }}
  .card h2 {{ font-family: 'Fraunces', Georgia, serif; font-style: italic; color: var(--olive); font-size: 21pt; font-weight: 600; }}
  .card h3 {{ margin-top: 4mm; font-size: 9pt; letter-spacing: .16em; text-transform: uppercase; color: var(--clay); font-weight: 800; }}
  .ing {{ list-style: none; margin-top: 2mm; }}
  .ing li {{ font-size: 11.5pt; padding: 1.4mm 0; border-bottom: .3mm dashed var(--line); }}
  .ing li::before {{ content: "✓"; color: var(--olive); font-weight: 800; margin-right: 2.5mm; }}
  .method {{ list-style: none; margin-top: 2mm; counter-reset: s; }}
  .method li {{ counter-increment: s; display: flex; gap: 3mm; align-items: baseline; font-size: 11.5pt; padding: 1.3mm 0; line-height: 1.35; }}
  .method li::before {{ content: counter(s); flex: none; width: 6.2mm; height: 6.2mm; border-radius: 50%; background: var(--olive); color: #fff; font-weight: 800; font-size: 9pt; display: grid; place-items: center; transform: translateY(.6mm); }}

  .scan {{ display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; background: var(--pist); border-radius: 4mm; padding: 5mm 4mm; }}
  .qr {{ width: 44mm; height: 44mm; background: #fff; padding: 3mm; border-radius: 2.5mm; }}
  .qr svg {{ width: 100%; height: 100%; display: block; }}
  .scan .cta {{ margin-top: 3.5mm; font-weight: 800; font-size: 13pt; color: var(--olive); }}
  .scan .url {{ margin-top: 1mm; font-size: 9.2pt; font-weight: 600; color: var(--cocoa); word-break: break-all; }}

  footer {{ margin-top: auto; margin-left: -14mm; margin-right: -14mm; background: var(--olive); color: var(--ivory); padding: 6mm 14mm; display: flex; justify-content: space-between; align-items: center; gap: 6mm; }}
  footer .pts {{ display: flex; gap: 5mm; font-weight: 700; font-size: 10.5pt; }}
  footer .pts span::before {{ content: "●"; color: var(--sand); margin-right: 2mm; font-size: 7pt; vertical-align: 1.2pt; }}
  footer .site {{ font-family: 'Fraunces', Georgia, serif; font-size: 15pt; font-weight: 700; color: #fff; }}
{t["css"]}</style></head>
<body><div class="page">
  <div class="blob b1"></div>
  <header>
    <img src="{logo}" alt="Cook Next Door">
    <span class="tag">{t["tag"]}</span>
  </header>

  <p class="eyebrow">{t["eyebrow"]}</p>
  <h1>{t["h1a"]}<br><em>{t["h1b"]}</em></h1>
  <p class="lede">{t["lede"]}</p>

  <div class="plates">
    <div class="plate"><img src="{photos[0]}" alt=""></div>
    <div class="plate"><img src="{photos[1]}" alt=""></div>
    <div class="plate"><img src="{photos[2]}" alt=""></div>
  </div>

  <section class="card">
    <div>
      <h2>{t["h2"]}</h2>
      <h3>{t["need"]}</h3>
      <ul class="ing">
{li(t["items"])}
      </ul>
      <h3>{t["method"]}</h3>
      <ol class="method">
{li(t["steps"])}
      </ol>
    </div>
    <div class="scan">
      <div class="qr">{qr}</div>
      <p class="cta">{t["cta"]}</p>
      <p class="url">cooknextdoor.ai/join-as-chef</p>
    </div>
  </section>

  <footer>
    <div class="pts">{"".join(f"<span>{x}</span>" for x in t["pts"])}</div>
    <div class="site">cooknextdoor.ai</div>
  </footer>
</div></body></html>"""

DEVA_CSS = """
  body { font-family: 'Mukta', 'Plus Jakarta Sans', sans-serif; }
  h1, .card h2, footer .site { font-family: 'SERIF', 'Fraunces', serif; }
  .eyebrow { margin-top: 5mm; }
  .lede { margin-top: 4mm; line-height: 1.4; }
  .plates { margin-top: 6mm; }
  .plate { width: 44mm; height: 44mm; }
  .plate:nth-child(2) { width: 50mm; height: 50mm; }
  .card { margin-top: 7mm; padding: 6mm 8mm 6mm 9mm; }
  .ing li { padding: 1mm 0; }
  .method li { padding: .8mm 0; }
  .nw { white-space: nowrap; }
  h1 { font-size: 35pt; line-height: 1.2; font-weight: 400; }
  h1 em { font-weight: 400; }
  .eyebrow, .card h3, .tag { letter-spacing: .04em; }
  .eyebrow { font-size: 13pt; }
  .card h3 { font-size: 11pt; }
  .card h2 { font-weight: 400; font-style: normal; font-size: 22pt; }
  .lede { font-size: 14pt; }
  .ing li, .method li { font-size: 12.5pt; }
  .scan .cta { font-size: 13pt; line-height: 1.3; }
  footer .pts { font-size: 11.5pt; }
"""

COPY = {
  "en": dict(lang="en", title="Cook Next Door: Home chefs, pre-register", fonts="", css="",
    tag="Chef pre-registration open", eyebrow="Calling home chefs",
    h1a="Cook from home.", h1b="Earn from your kitchen.",
    lede="Cook Next Door is launching soon in <b>Mumbai, Navi Mumbai and Panvel</b>. Pre-register now and we'll contact you before launch.",
    h2="Recipe for joining", need="You'll need", method="Method",
    items=["Your home kitchen", "The dishes you love to cook", "Your mobile (WhatsApp) number"],
    steps=["Scan the QR code", "Fill in the short form: your food, prices and timings", "We'll contact you before launch"],
    cta="Scan to pre-register", pts=["Free to pre-register", "You set your menu and prices", "18+ only"]),
  "hi": dict(lang="hi", title="Cook Next Door: होम शेफ़ प्री-रजिस्ट्रेशन",
    fonts="&family=Mukta:wght@400;500;600;700;800&family=Tiro+Devanagari+Hindi:ital@0;1",
    css=DEVA_CSS.replace("SERIF", "Tiro Devanagari Hindi"),
    tag="शेफ़ प्री-रजिस्ट्रेशन शुरू", eyebrow="होम शेफ़्स के लिए खुला निमंत्रण",
    h1a="घर पर खाना बनाइए।", h1b="अपनी रसोई से कमाइए।",
    lede="Cook Next Door जल्द ही <b>मुंबई, नवी मुंबई और पनवेल</b> में शुरू हो रहा है। अभी प्री-रजिस्टर करें, लॉन्च से पहले हम आपसे संपर्क करेंगे।",
    h2="जुड़ने की रेसिपी", need="सामग्री", method="विधि",
    items=["आपकी घर की रसोई", "आपके पसंदीदा पकवान", "आपका मोबाइल (WhatsApp) नंबर"],
    steps=["QR कोड स्कैन करें", "छोटा-सा फ़ॉर्म भरें: आपका खाना, दाम और समय", "लॉन्च से पहले हम आपसे संपर्क करेंगे"],
    cta="प्री-रजिस्टर करने के लिए<br>स्कैन करें", pts=["प्री-रजिस्ट्रेशन मुफ़्त", "मेन्यू और दाम आप तय करें", "केवल 18+"]),
  "mr": dict(lang="mr", title="Cook Next Door: घरगुती शेफ प्री-रजिस्ट्रेशन",
    fonts="&family=Mukta:wght@400;500;600;700;800&family=Tiro+Devanagari+Marathi:ital@0;1",
    css=DEVA_CSS.replace("SERIF", "Tiro Devanagari Marathi"),
    tag="शेफ प्री-रजिस्ट्रेशन सुरू", eyebrow="घरगुती शेफ्सना आमंत्रण",
    h1a="घरी स्वयंपाक करा.", h1b="आपल्या स्वयंपाकघरातून कमवा.",
    lede="Cook Next Door लवकरच <b>मुंबई, नवी मुंबई आणि पनवेल</b>मध्ये सुरू होत आहे. आत्ताच प्री-रजिस्टर करा, लॉन्चपूर्वी आम्ही तुमच्याशी संपर्क साधू.",
    h2="सामील होण्याची रेसिपी", need="साहित्य", method="कृती",
    items=["तुमचे घरचे स्वयंपाकघर", "तुम्हाला आवडणारे पदार्थ", "तुमचा मोबाईल (WhatsApp) नंबर"],
    steps=["QR कोड स्कॅन करा", "छोटा फॉर्म भरा: तुमचे पदार्थ, किंमती आणि वेळा", "लॉन्चपूर्वी आम्ही तुमच्याशी संपर्क साधू"],
    cta="प्री-रजिस्टर करण्यासाठी<br>स्कॅन करा", pts=["प्री-रजिस्ट्रेशन मोफत", "मेन्यू आणि किंमती तुम्ही ठरवा", "फक्त 18+"]),
}

for code, t in COPY.items():
    name = "chef-preregistration-flyer" + ("" if code == "en" else f"-{code}") + ".html"
    if code != "en":
        t = {**t, "lede": t["lede"].replace("प्री-रजिस्टर", '<span class="nw">प्री-रजिस्टर</span>')}
    (OUT / name).write_text(render(t))
    print("wrote", name)
