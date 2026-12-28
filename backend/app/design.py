"""The project deliverable determines the presentation, independently of sector."""

import re

WEB = r"(?:web[ -]?sites?|landing pages?|web[ -]?pages?|web design|online (?:shop|store)|e-commerce site|ecommerce site|site|वेबसाइट)"
REQUEST = r"(?:need|want|would like|i'd like|we'd like|require|looking for|build|create|design|develop|redesign|revamp|make|launch|commission|quote for|requesting|set up|rebuild|developing)"
OTHER = r"(?:logo|branding|app|copy|content|seo|graphics?|photos?|banners?|campaign|poster|packaging|illustrations?|theme|video|audit|maintenance|hosting|marketing|ads?)"


def design_mode(text: str) -> str:
    # A reference, URL, existing asset or uncertain requirement is insufficient.
    cleaned = re.sub(r"https?://\S+|www\.\S+", "", text.casefold().replace("’", "'"))
    website = False
    for clause in re.split(r"[.!?;\n,]|\b(?:but|instead|however)\b", cleaned):
        clause = clause.strip()
        for match in re.finditer(rf"\b{WEB}\b", clause):
            before, after = clause[: match.start()], clause[match.end() :]
            if re.search(
                r"\b(?:no|not|never|without|don't|doesn't|won't|skip|cancel|forget|avoid|exclude|rather than|instead of)\b[^,]{0,55}$",
                before,
            ) or re.match(
                r"\s+(?:is )?(?:not needed|not required|isn't needed|later|out of scope)",
                after,
            ):
                website = False
                continue
            if (
                re.search(
                    r"\b(?:construction|job|building|work|excavation|camp|industrial|waste|mining|archaeological) $",
                    before,
                )
                and match[0] == "site"
            ):
                continue
            if re.search(
                r"\b(?:for|on|from|to|about|of|at|via|match|using|visit|see)\s+(?:(?:the|our|my|your|their|this|that|current|existing|old)\s+)*$",
                before,
            ) and not re.search(
                r"\b(?:looking|quote|proposal|estimate|pricing) for (?:a |an |the )?$",
                before,
            ):
                continue
            if re.search(
                r"\b(?:maybe|perhaps|possibly|example|(?<!would )(?<!'d )like|reference|style of|inspired by|link to|visit|check|view)\b.{0,40}$",
                before,
            ):
                continue
            if re.match(
                rf"\s+(?:{OTHER}|url|link|as (?:a )?reference|inspiration|examples?|templates? for social)\b",
                after,
            ):
                continue
            if re.search(
                rf"\b{OTHER}\b.{{0,40}}\b(?:for|on|to|from|of)\b.{{0,25}}$", before
            ):
                continue
            prefix = re.split(r"\b(?:and|plus)\b", before)[-1]
            if re.search(rf"\b{OTHER}\b", prefix) and not re.search(
                r"\b(?:redesign|rebuild)\b", prefix
            ):
                continue
            if (
                re.search(rf"\b{REQUEST}\b.{{0,72}}$", before)
                or re.match(
                    r"\s*(?:redesign|development|build|needed|required|बन|चाहिए)", after
                )
                or (
                    not before.strip()
                    or re.fullmatch(
                        r"(?:a |an )?(?:new |modern |business |portfolio |simple |responsive |ecommerce |e-commerce )*",
                        before,
                    )
                )
                and re.match(r"\s*(?:$|for\b|with\b|design\b)", after)
            ):
                website = True
    return "website" if website else "theme"


def design_prompt(text: str) -> str:
    shared = (
        "Infer the actual business, offer, audience and requested deliverable from the source. "
        "Any industry or niche is valid. Ignore an inaccurate or generic industry hint. "
        "Set business to a concise public description of this specific field. "
        "Choose a fitting motif, typography, contrasting hex colors and original headline for each direction. "
        "Explain the business fit in rationale. Never expose contact details or invent facts or endorsements. "
    )
    if design_mode(text) == "website":
        return (
            shared
            + "Create website templates with specific page section names and a relevant action for this business."
        )
    return shared + (
        "Create visual brand themes for the requested non-web deliverable. No websites, navigation, pages, buttons or calls to action. "
        "Use headline for a theme name, sections for two to four short visual keywords about texture, imagery or tone, "
        "and action for a short mood descriptor. Layout only determines mood board composition."
    )


def public_subject(text, industry, client):
    """Only propose short business noun phrases for the freelancer to review."""
    for match in re.finditer(
        r"\b(?:for (?:my |our |a |an )?|we (?:run|operate|own) (?:a |an )?|i (?:run|own) (?:a |an )?)"
        r"([^\W\d_][\w-]*(?: [^\W\d_][\w-]*){0,5})",
        text,
        re.IGNORECASE,
    ):
        phrase = re.split(
            r"\s+(?:that|and|with|which|to|for|called|named|based|in|we|please|who|but|is|using|by)\b",
            match[1],
            flags=re.IGNORECASE,
        )[0]
        if len(phrase) >= 3 and not re.search(
            rf"\b(?:{WEB}|{OTHER}|private|confidential|password|email)\b",
            phrase,
            re.IGNORECASE,
        ):
            return phrase[:54].capitalize()
    return (
        industry
        if industry != "General business"
        else re.sub(r"[<>\r\n]", "", client).strip()[:54] or "Your business"
    )


def valid_sector(value):
    return any(c.isalpha() for c in value) and not re.search(
        r"[<>@\r\n:]|\d(?:[ ()-]*\d){6}|www\.", value, re.IGNORECASE
    )
