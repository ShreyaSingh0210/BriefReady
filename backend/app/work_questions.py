"""Service-specific questions shared by all invitation flows. No network calls."""

import re

from app.design import public_subject

# More specific deliverables take priority over the platform or distribution channel.
SERVICES = [
    (
        "chatbot",
        r"chat ?bots?|conversational ai|ai assistant",
        [
            "Which three customer questions should the chatbot answer for {business}?",
            "Where will the bot run and which approved sources should it use?",
            "When should it hand a conversation to a person, and what information must it never store?",
        ],
    ),
    (
        "invoice",
        r"invoic\w*.*(?:automat\w*|workflow)|automat\w*.*invoic\w*",
        [
            "What should trigger each invoice for {business}, and where do the line items come from?",
            "Which accounting software, tax rules, currencies and numbering scheme must we support?",
            "How should duplicate or disputed invoices be flagged, and who approves sending?",
        ],
    ),
    (
        "dashboard",
        r"dashboards?|power bi|tableau",
        [
            "Which decisions should the dashboard help the team at {business} make?",
            "Which metrics matter most, and how do you calculate each one?",
            "Where are the data stored and how frequently must the figures refresh?",
            "Which filters, drill-downs and user access levels do you need?",
        ],
    ),
    (
        "ai",
        r"ai (?:system|model|agent|development|solution|tool|automation)s?|artificial intelligence|machine learning|intelligent system",
        [
            "What task should the AI perform for {business}? Give one example input and the ideal result.",
            "Which data may it use, and which information must remain private?",
            "How will you measure accuracy, and when must a person review a result?",
            "Which existing tools must the system connect to?",
        ],
    ),
    (
        "script",
        r"(?:youtube|video|film|podcast|reel) scripts?|scriptwriting|script writing|write (?:me )?(?:a )?script",
        [
            "What should viewers learn about {business} by the end of the script?",
            "How long should the narration run, and who will present it?",
            "What opening hook, supporting facts and closing action should we include?",
            "Do you need scene directions, B-roll cues or only spoken lines?",
        ],
    ),
    (
        "podcast",
        r"podcasts?",
        [
            "How many speakers and separate audio tracks does each episode have?",
            "Which parts of the conversation should stay intact, and how tightly should pauses be edited?",
            "What intro, music rights, loudness target and publishing formats should we use for {business}?",
        ],
    ),
    (
        "wedding",
        r"(?:wedding|bridal).*(?:film|video|edit)|(?:edit|film|video).*wedding",
        [
            "Which ceremonies, people and traditions must appear in the wedding film?",
            "Which vows or speeches should drive the story, and is there anything to leave out?",
            "What music and colour references capture the mood you want?",
            "Which highlight and full-length cuts do you need, and who may view each one?",
        ],
    ),
    (
        "poster",
        r"posters?|flyers?|brochures?",
        [
            "What headline and essential details must be readable at a glance on the poster?",
            "Where will {business} display it, and which print sizes, bleed or digital dimensions are required?",
            "Which logos, sponsor credits, QR code or contact details should appear?",
        ],
    ),
    (
        "logo",
        r"logos?|wordmark",
        [
            "What exact name or initials should appear in the logo for {business}?",
            "Which symbols, colours or competitor marks should we embrace or avoid?",
            "Where must the logo work at its smallest size, and which vector and monochrome versions do you need?",
        ],
    ),
    (
        "identity",
        r"brand (?:identity|design|kit|guidelines)|branding|rebrand\w*|visual identity",
        [
            "What makes {business} different from the alternatives your customers consider?",
            "Which three traits should the brand express? Which styles feel too similar to competitors?",
            "Which assets are in scope: logo suite, type, colours, voice, templates or a brand guide?",
        ],
    ),
    (
        "seo",
        r"seo|search engine optimi[sz]ation",
        [
            "Which searches and locations should bring qualified visitors to {business}?",
            "Which pages currently attract traffic, and where do visitors drop off?",
            "What CMS and analytics tools are in place, and do you need a technical audit, content work or both?",
            "What organic traffic or enquiry baseline should we compare against?",
        ],
    ),
    (
        "launch",
        r"product launch|launch campaign|launch marketing",
        [
            "What is launching at {business}, and why would customers switch to it?",
            "Which dates matter for teasers, pre-orders, launch and follow-up?",
            "What channels, launch offers and stock limits should shape the campaign?",
        ],
    ),
    (
        "googleads",
        r"google ads?|adwords|paid search|ppc",
        [
            "Which products, locations and high-intent keywords should the Google Ads campaign prioritise?",
            "Which searches must be excluded and what daily media spend is authorised?",
            "Which landing page and conversion event will we use to measure cost per customer for {business}?",
        ],
    ),
    (
        "ads",
        r"ads?|adverts?|advertis\w*|paid campaign|ad creatives?|commercials?",
        [
            "Which offer from {business} should the ad lead with, and what proof can we show?",
            "Which audience, locations and placements should we target or exclude?",
            "What counts as a conversion, where should the ad lead and what cost per result is acceptable?",
            "Are we producing creative only or managing the campaign and media spend too?",
        ],
    ),
    (
        "reels",
        r"reels?|youtube shorts|tiktok",
        [
            "How many vertical clips do you need, and what should hook viewers in the first two seconds?",
            "Which moments or products from {business} should each clip highlight?",
            "What caption language, music rights and safe areas should we plan for?",
        ],
    ),
    (
        "video",
        r"videos?|footage|films?|videography|motion graphics|youtube edit(?:ing)?",
        [
            "Which story or key moments should the video communicate about {business}?",
            "Which editing references capture the pacing, transitions and colour treatment you like?",
            "What voice-over, music licensing, captions and sound cleanup are needed?",
        ],
    ),
    (
        "blog",
        r"blogs?|articles?",
        [
            "What question should this article answer for readers of {business}?",
            "How technical should the article be, and which sources or examples should it cite?",
            "What word count, search terms and editorial style should guide the draft?",
        ],
    ),
    (
        "description",
        r"product (?:descriptions?|copy|listings?)",
        [
            "How many products and variants need copy, and where will the descriptions appear?",
            "Which specifications, benefits and verified claims distinguish the products from {business}?",
            "What character limits, keywords and tone apply to each listing?",
        ],
    ),
    (
        "management",
        r"social media manag\w*|manag\w*.*(?:social media|instagram|facebook)|instagram (?:page|profile)|improve.*instagram",
        [
            "Which parts of the current social presence of {business} are underperforming?",
            "What should change in the bio, highlights, content calendar and posting frequency?",
            "Who approves posts, handles messages and escalates complaints?",
            "Which baseline metrics and reporting schedule should we use?",
        ],
    ),
    (
        "social",
        r"social media|content creat\w*|instagram posts?|content calendar",
        [
            "Which content pillars best represent {business}?",
            "Which platforms, post formats and weekly quantities do you need?",
            "Who provides visuals, approves captions and publishes the content?",
        ],
    ),
    (
        "growth",
        r"growth|grow\w*.*business|marketing|more customers|increase sales",
        [
            "Where does {business} lose customers today: discovery, enquiry, checkout or repeat purchases?",
            "Which channels have you tried, and what did each cost and return?",
            "What measurable change would count as growth, and over what period?",
        ],
    ),
]

CONTEXT = [
    (
        "reels video ads social",
        r"bakery|cakes?|pastries|baking",
        "Should we show the baking process, a finished order or a customer reaction? Which item should viewers order?",
    ),
    (
        "reels video ads social",
        r"dentist|clinic|patients?|healthcare",
        "Which treatment should we explain, and what consent or anonymisation is needed for patient footage?",
    ),
    (
        "reels video ads social",
        r"repairs?|mechanic|garage",
        "Which before-and-after repair should we show, and what signs tell someone to book a service?",
    ),
    (
        "reels video ads social",
        r"real estate|realtor|property|apartments?",
        "Which property features, neighbourhood details and viewing instructions should appear on screen?",
    ),
    (
        "reels video ads social",
        r"courses?|academy|college|tutoring",
        "Which learner outcome can we show, and how should viewers enrol or book a trial?",
    ),
    (
        "reels video ads social",
        r"clothing|apparel|fashion|garments?",
        "Which outfits should we show in motion, and what fit, fabric or styling details should viewers see?",
    ),
    (
        "website chatbot",
        r"delivery|shipping",
        "Where do you deliver, and which fees, cut-off times and order tracking rules should customers see?",
    ),
    (
        "chatbot",
        r"returns?|refunds?|exchanges?",
        "What order details can the bot check before explaining return eligibility or escalating a refund?",
    ),
    (
        "invoice",
        r"subscriptions?|recurring|monthly",
        "How should billing handle mid-cycle upgrades, pauses and cancellations?",
    ),
    (
        "dashboard invoice",
        r"excel|spreadsheet|google sheets",
        "Which sheets and columns contain the source records, and how should we handle blank or duplicated rows?",
    ),
    (
        "dashboard",
        r"inventory|stock",
        "Which stock levels should trigger alerts, and how should we handle transfers between locations?",
    ),
    (
        "blog description script",
        r"finance|investing|insurance",
        "Which figures, disclosures and approval checks are required before publishing?",
    ),
    (
        "poster",
        r"concert|music fest|gig",
        "Which performers get top billing, and where should readers find tickets and entry times?",
    ),
    (
        "identity logo",
        r"bakery|restaurant|cafe|food",
        "Where should we test the mark first: signage, menus, packaging or a small delivery app icon?",
    ),
    (
        "growth ads management",
        r"local|nearby|neighbourhood",
        "Which neighbourhoods can you serve, and how many new enquiries can the team handle each week?",
    ),
    (
        "video reels script",
        r"youtube",
        "Which YouTube retention drop-offs should we address, and do you need chapters, thumbnails or end screens?",
    ),
    (
        "video reels",
        r"viral|professional video",
        "What would make this feel professional to your viewers, and which share or watch-time target would define success?",
    ),
    (
        "video reels ads",
        r"promotional|promo",
        "Which benefit should the opening demonstrate, and what should viewers do after watching?",
    ),
    (
        "video ads",
        r"mobile app|app installs?",
        "Which app screens should we demonstrate, and should viewers install, sign up or start a trial?",
    ),
    (
        "reels management ads social video",
        r"instagram",
        "Which Instagram placements matter most: feed, Stories or Reels? Which action should viewers take?",
    ),
    (
        "ads social management",
        r"facebook",
        "Should Facebook leads go to Messenger, a lead form or a landing page, and who follows up?",
    ),
    (
        "ads website social video growth",
        r"restaurant|cafe|bistro|takeaway",
        "Which signature dish, service area or dining occasion should drive reservations or orders?",
    ),
    (
        "poster social ads",
        r"college|campus|university|event",
        "What event date, venue, eligibility rules and registration deadline should attendees see?",
    ),
    (
        "identity logo",
        r"clothing|apparel|fashion|garments?",
        "Which collections and materials define your clothing line, and how should it look on tags or embroidery?",
    ),
    (
        "identity logo launch growth",
        r"startup|start up",
        "Which early adopters are you trying to win, and what should make them trust a new brand?",
    ),
    (
        "blog script",
        r"technology|software|tech",
        "Which technology versions, benchmarks or working examples should we validate before publication?",
    ),
    (
        "dashboard",
        r"sales",
        "How should we account for refunds, discounts and sales targets across regions or reps?",
    ),
    (
        "website chatbot",
        r"repairs?|servicing",
        "Which repair jobs can customers book directly, and which need an inspection first?",
    ),
    (
        "website chatbot",
        r"clinics?|dental|patients?",
        "Which services should patients be able to request without sharing sensitive medical details?",
    ),
    (
        "website chatbot",
        r"booking|appointments?",
        "How should available slots, confirmations and cancellations work?",
    ),
    (
        "website",
        r"ecommerce|e commerce|online store|checkout",
        "Which payment methods, delivery zones and return rules should checkout support?",
    ),
    (
        "website identity logo",
        r"modern",
        "Which example feels modern to you, and what specifically should we borrow or avoid?",
    ),
]


def work_questions(industry, text, client, web):
    clean = re.sub(r"https?://\S+|\S+@\S+", "", text.casefold())
    clean = re.sub(r"[-–—\s]+", " ", clean)

    def has(pattern):
        return re.search(rf"\b(?:{pattern})\b", clean)

    # A short description of the business is preferable to an email handle.
    business = public_subject(text, industry, client)
    if not business or business.casefold() in {
        "them",
        "my business",
        "youtube",
        "instagram",
        "facebook",
        "my",
        "our",
        "a",
        "an",
        "the",
        "us",
        "me",
        "you",
        "your business",
    }:
        business = client or "your business"

    business = business[:54]
    # Prefer the requested service over services mentioned as business context.
    scope = re.sub(
        r"\b(?:not|without|no) (?:an? )?(?:website|logo|ads?|video|poster|chatbot|dashboard)\b",
        "",
        clean,
    )
    primary = re.split(r"\bfor (?:my|our|a|an|the)\b", scope, maxsplit=1)[0]

    def match_services(source):
        return [
            (key, qs)
            for key, pattern, qs in SERVICES
            if re.search(rf"\b(?:{pattern})\b", source)
        ]

    matches = match_services(primary) or match_services(scope)
    # Match sector cues in an explicit industry field or business name too,
    # without treating a business name as a requested service.
    context_text = f"{clean} {industry.casefold()} {client.casefold()}"
    if web:
        key = "website"
        labels = [
            "Which pages and features does {business} need at launch, and which can wait?",
            "Do you already have a domain, hosting and content management system, or should we arrange them?",
        ]
    elif matches:
        key, labels = matches[0]
        labels = labels.copy()
    else:
        key = "general"
        labels = [
            "What exactly should we deliver for {business}, and what is outside the scope?",
            "Where will the finished work be used, and which formats or technical constraints apply?",
            "Which example comes closest to what you need, and what would you change?",
        ]
    if key in {"reels", "video", "wedding"} or (key == "ads" and has("video")):
        labels.append(
            "How much raw footage is available, and what still needs to be filmed?"
        )
        if not has(r"\d+ ?(?:s|sec|seconds?|min|minutes?|hours?)"):
            labels.append(
                "What final runtime, aspect ratios and export resolutions do you need?"
            )
        else:
            labels.append(
                "What aspect ratios, export resolutions and alternate cuts do you need?"
            )
    if key == "video" and not has("youtube|instagram|tiktok|facebook"):
        labels.append(
            "Where will you publish the video, and which platform delivery specifications apply?"
        )
    if key == "ads" and has("video"):
        labels.append(
            "Which product moment should open the video, and what captions or voice-over do you need?"
        )
    if key == "video" and has(r"wedding"):
        labels.append("Which moments of the ceremony and reception must be included?")
    if key == "general":
        labels.append(
            "Walk us through one real situation where this work should help your customer or team."
        )
    if key in {
        "logo",
        "identity",
        "poster",
        "video",
        "reels",
        "blog",
        "website",
        "ads",
        "social",
    } and has(r"b2b|enterprise|wholesale"):
        labels.append(
            "Who makes the buying decision, and which proof of experience or results do they need?"
        )
    if not any("{business}" in label for label in labels):
        labels.append(
            "What should someone remember about {business} after seeing the finished work?"
        )
    return (
        key,
        [s.replace("{business}", business) for s in labels],
        [
            q
            for services, pattern, q in CONTEXT
            if key in services.split()
            and re.search(rf"\b(?:{pattern})\b", context_text)
        ][:3],
    )
