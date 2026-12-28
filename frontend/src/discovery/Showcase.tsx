import { useId, useRef, useState } from "react";
import { X, Maximize2 } from "lucide-react";
import type { Concept, Form } from "./service";
const palette: Record<string, string[]> = {
  Sand: ["#f5e8d1", "#422e20", "#b65732"],
  Forest: ["#173e34", "#fff5da", "#dba458"],
  Ink: ["#171a20", "#fffaf4", "#a9bfee"],
  Citrus: ["#f6cb52", "#2e2419", "#ac3517"],
  Rose: ["#f4e2df", "#392332", "#b14755"],
  Ice: ["#dfedfa", "#132640", "#3262ac"],
};
const fonts: Record<string, string> = {
  Serif: "Georgia,serif",
  Mono: "monospace",
  Sans: "'Inter Variable',sans-serif",
};
function Artwork({ industry, variant }: { industry: string; variant: number }) {
  const id = useId();
  return (
    <svg
      aria-hidden="true"
      className="artwork"
      viewBox="0 0 320 260"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#ffffff" stopOpacity=".38" />
          <stop offset=".65" stopColor="#100c13" stopOpacity=".15" />
          <stop offset="1" stopColor="#100c13" stopOpacity=".54" />
        </linearGradient>
      </defs>
      <path fill="var(--tone)" d="M0 0h320v260H0z" />
      <path fill={"url(#" + id + ")"} d="M0 0h320v260H0z" />
      <g
        transform={
          "translate(160 130) scale(" +
          (variant === 1 ? 1.32 : variant === 2 ? 0.85 : 1) +
          ") rotate(" +
          (industry === "Real estate" ? 0 : variant === 1 ? -14 : 8) +
          ")"
        }
      >
        {industry === "Restaurant" || industry === "Bakery" ? (
          <>
            <ellipse
              fill="#241302"
              opacity=".25"
              cx="18"
              cy="21"
              rx="103"
              ry="97"
            />
            <circle r="104" fill="#e3d1b3" />
            <circle r="99" fill="#f8f3e8" />
            <circle r="82" fill="#e7dfc9" />
            <path
              stroke="#fdf9eb"
              strokeWidth="13"
              fill="none"
              d="M53 -22 Q131 -21 102 12 Q88 29 54 20"
            />
            <circle r="72" fill="#fdf9eb" />
            <circle r="63" fill="#65361b" />
            <circle r="59" fill="#b7733b" />
            <circle r="53" fill="#c88445" />
            <g fill="#fff1cc" transform="rotate(-27)">
              <path d="M0 44Q-77-6-33-27Q-49-4 0 35Q49-4 33-27Q77-6 0 44" />
              <path d="M0 26Q-60-15-21-35Q-32-13 0 17Q32-13 21-35Q60-15 0 26" />
              <path d="M0 10Q-36-26-13-35Q-5-39 0-28Q5-39 13-35Q36-26 0 10" />
            </g>
            {[-139, 129, 143, -117].map((x, i) => (
              <g
                key={x}
                transform={
                  "translate(" +
                  x +
                  " " +
                  [-53, 76, 49, -80][i] +
                  ") rotate(" +
                  i * 39 +
                  ")"
                }
              >
                <ellipse rx="10" ry="16" fill="#35180e" />
                <path
                  d="M0-15C-8 1 7 1 0 15"
                  stroke="#ba875c"
                  fill="none"
                  strokeWidth="2"
                />
              </g>
            ))}
          </>
        ) : industry === "Fashion" ? (
          <>
            <path
              d="M0-87q-10-12 0-19t7 14l-7 6v10L-74-45H74L0-76"
              fill="none"
              stroke="#e6c9a0"
              strokeWidth="4"
            />
            <path
              d="M-26-76L-72-61L-117 61L-81 80L-53 14L-58 100H58L53 14L81 80L117 61L72-61L26-76Q0-51-26-76"
              fill="#1f1620"
              opacity=".22"
              transform="translate(10 13)"
            />
            <path
              d="M-26-76L-72-61L-117 61L-81 80L-53 14L-58 100H58L53 14L81 80L117 61L72-61L26-76Q0-51-26-76"
              fill={variant === 1 ? "#202735" : "#fff3e0"}
            />
            <g
              fill="none"
              stroke={variant === 1 ? "#f8eee7" : "#874e43"}
              opacity=".46"
              strokeWidth="2"
            >
              <path d="M-33-74Q0-34 33-74M-72-61L-53 14M72-61L53 14M-58 88H58M-112 50L-77 69M112 50L77 69" />
              {Array.from({ length: 9 }, (_, n) => (
                <path key={n} d={"M-54 " + (n * 11 - 23) + "q54 9 108 0"} />
              ))}
            </g>
          </>
        ) : industry === "Real estate" ? (
          <>
            <circle cx="80" cy="-70" r="34" fill="#fff1bd" />
            <path
              d="M-220 90L-143 23L-90 50L95-26L210 75V180H-220"
              fill="#536956"
            />
            <path d="M-114 95V-34L-50-91L17-34V95Z" fill="#f5e3be" />
            <path d="M-50-91H42L112-34H17Z" fill="#483d37" />
            <path d="M17-34H112V95H17Z" fill="#b68661" />
            <path
              fill="#233b42"
              d="M-78 95V20H-29V95M35 50V-7H95V50M-75-8V-40H-23V-8"
            />
          </>
        ) : (
          <>
            <circle r="100" fill="var(--sheet)" />
            <path fill="var(--tone)" d="M-70 62V0Q-70-91 0-91T70 0V62" />
            <circle cy="-23" r="32" fill="var(--sheet)" />
            <path d="M-92 70L-27 3L13 41L52 0L98 70" fill="var(--print)" />
          </>
        )}
      </g>
    </svg>
  );
}
function Detail({ industry, index }: { industry: string; index: number }) {
  if (index === 0) return <Artwork industry={industry} variant={0} />;
  if (industry === "Restaurant" || industry === "Bakery")
    return (
      <svg className="artwork" aria-hidden="true" viewBox="0 0 320 260">
        <rect
          width="320"
          height="260"
          fill={index === 1 ? "#d6aa78" : "#47342c"}
        />
        <ellipse
          cx="160"
          cy="151"
          rx="123"
          ry="93"
          fill="#281517"
          opacity=".28"
        />
        <ellipse cx="154" cy="139" rx="123" ry="94" fill="#fff1da" />
        <ellipse cx="154" cy="139" rx="108" ry="81" fill="#e5c6a2" />
        {index === 1 ? (
          <g transform="rotate(-15 160 130)">
            <path fill="#7d3921" d="M60 115L220 90L232 186L70 195Z" />
            <path fill="#e6ae71" d="M65 149L226 134L229 151L68 166Z" />
            <path fill="#492617" d="M60 115L197 54L220 90L229 114L70 135Z" />
            <path
              fill="#fff5df"
              d="M100 102Q118 51 151 83Q182 41 197 89L150 108Z"
            />
            <circle cx="163" cy="71" r="17" fill="#b52e27" />
          </g>
        ) : (
          <g transform="rotate(22 160 130)">
            <path
              stroke="#80401c"
              strokeWidth="9"
              fill="#cd7828"
              d="M50 174Q20 61 154 50Q265 51 265 166L211 149Q167 107 110 147Z"
            />
            {[0, 1, 2, 3, 4].map((k) => (
              <path
                key={k}
                transform={"rotate(" + (k - 2) * 31 + " 154 168)"}
                fill="#e6a14b"
                stroke="#a0521d"
                strokeWidth="5"
                d="M133 133L114 57Q154 28 192 57L171 133Z"
              />
            ))}
          </g>
        )}
      </svg>
    );
  if (industry === "Fashion")
    return (
      <svg className="artwork" aria-hidden="true" viewBox="0 0 320 260">
        <rect
          width="320"
          height="260"
          fill={index === 1 ? "#e8d6c7" : "#a8a4a2"}
        />
        {index === 1 ? (
          <>
            <path
              d="M111 123Q112 10 161 30T206 121"
              stroke="#452820"
              strokeWidth="12"
              fill="none"
            />
            <path d="M82 98L232 98L251 218L68 218Z" fill="#8a4731" />
            <path d="M82 98L156 164L232 98Z" fill="#622e1e" />
            <circle cx="156" cy="153" r="9" fill="#e6b667" />
          </>
        ) : (
          <>
            <path
              fill="#1a2431"
              d="M99 25H218L250 233H171L155 103L137 233H68Z"
            />
            <path
              stroke="#adb3bd"
              fill="none"
              d="M99 45H217M119 45Q118 78 91 82M198 45Q200 81 228 82M156 45V95"
            />
          </>
        )}
      </svg>
    );
  return <Artwork industry={industry} variant={index} />;
}
function Mark({ c }: { c: Concept }) {
  const motif =
    c.motif && c.motif !== "Auto"
      ? c.motif
      : { split: "Orbit", grid: "Bloom", poster: "Prism" }[c.layout] || "Wave";
  return (
    <svg viewBox="-120 -120 240 240" className="artwork" aria-hidden="true">
      <rect x="-120" y="-120" width="240" height="240" fill="var(--tone)" />
      <g fill="none" stroke="var(--sheet)" strokeWidth={3}>
        {Array.from({ length: 12 }, (_, i) =>
          motif === "Wave" ? (
            <path
              key={i}
              transform={"translate(0 " + (i * 11 - 60) + ")"}
              d="M-120 0 Q -70 -82 0 0 T120 0"
            />
          ) : motif === "Prism" ? (
            <path
              key={i}
              transform={"rotate(" + i * 7 + ") scale(" + (1 - i * 0.063) + ")"}
              d="M0 -104 L92 58 H-92 Z"
            />
          ) : (
            <ellipse
              key={i}
              transform={"rotate(" + i * (motif === "Bloom" ? 30 : 15) + ")"}
              rx={motif === "Bloom" ? 24 : 42}
              ry={motif === "Bloom" ? 49 : 97}
              cy={motif === "Bloom" ? -48 : 0}
            />
          ),
        )}
      </g>
    </svg>
  );
}

function Theme({ c, form }: { c: Concept; form: Form }) {
  const tones = palette[c.palette] || palette.Sand;
  const colors = [
    c.background || tones[0],
    c.foreground || tones[1],
    c.accent || tones[2],
  ];
  return (
    <div
      className={"themeBoard " + c.layout}
      style={
        {
          "--sheet": colors[0],
          "--print": colors[1],
          "--tone": colors[2],
          "--space": c.spacing === "Compact" ? "4cqw" : "7cqw",
          "--radius": c.corners === "Square" ? "0" : "4cqw",
          fontFamily: fonts[c.bodyFont || "Sans"],
        } as React.CSSProperties
      }
    >
      <div>
        <span>
          {form.client} · {c.business || form.industry}
        </span>
        <div className="themeSample">
          <Mark c={c} />
          <strong style={{ fontFamily: fonts[c.font] }}>Aa</strong>
        </div>
        <strong style={{ fontFamily: fonts[c.font] }}>{c.headline}</strong>
        <div className="themeTones">
          {colors.map((color, i) => (
            <i key={i} style={{ background: color }} />
          ))}
        </div>
        <span>
          {c.business ? [c.action, ...c.sections].join(" · ") : c.palette}
        </span>
      </div>
    </div>
  );
}
function Site({ c, form, full }: { c: Concept; form: Form; full?: boolean }) {
  const tones = palette[c.palette] || palette.Sand;
  if (form.designMode !== "website") return <Theme c={c} form={form} />;
  const variant =
    c.art === "Detail"
      ? 1
      : c.art === "Silhouette"
        ? 2
        : ["split", "grid", "poster"].indexOf(c.layout);
  return (
    <div
      className={"site " + c.layout}
      style={
        {
          "--sheet": c.background || tones[0],
          "--print": c.foreground || tones[1],
          "--tone": c.accent || tones[2],
          "--cut": c.corners === "Square" ? "0" : "1.8cqw",
          "--pad": c.spacing === "Compact" ? "3cqw" : "6cqw",
          fontFamily: fonts[c.bodyFont || "Sans"],
        } as React.CSSProperties
      }
    >
      <div className={"siteNav " + c.nav}>
        <b>{form.client}</b>
        <div>{c.sections.join("　")}</div>
      </div>
      <div className="siteHero">
        <div>
          <small>{c.business || form.industry}</small>
          <b style={{ fontFamily: fonts[c.font] }}>{c.headline}</b>
          <em>{c.action} →</em>
        </div>
        {c.motif && c.motif !== "Auto" ? (
          <Mark c={c} />
        ) : (
          <Artwork industry={form.industry} variant={variant} />
        )}
      </div>
      {(full ? c.sections : c.sections.slice(0, 1)).map((s, i) => (
        <div key={s + i} className="siteBand">
          <b style={{ fontFamily: fonts[c.font] }}>{s}</b>
          <div>
            {["Booking", "Contact", "Locations"].includes(s) ? (
              <div className="siteForm">
                {s === "Booking" ? (
                  <>
                    <span>Date</span>
                    <span>Time</span>
                    <span>
                      {form.industry === "Restaurant" ? "Guests" : "Service"}
                    </span>
                  </>
                ) : s === "Locations" ? (
                  <>
                    <span>Find us</span>
                    <span>Directions ↗</span>
                  </>
                ) : (
                  <>
                    <span>Your name</span>
                    <span>Email</span>
                    <span>Get in touch →</span>
                  </>
                )}
              </div>
            ) : (
              [0, 1, 2].map((n) => (
                <Detail key={n} industry={form.industry} index={(n + i) % 3} />
              ))
            )}
          </div>
        </div>
      ))}
      {full && (
        <div className="siteNav">
          <b>{form.client}</b>
          {c.action} ↗
        </div>
      )}
    </div>
  );
}
export function Showcase({
  form,
  choices,
  change,
  edit,
}: {
  form: Form;
  choices: Record<string, string>;
  change?: (v: Record<string, string>) => void;
  edit?: (c: Concept) => void;
}) {
  const website = form.designMode === "website";
  const dialog = useRef<HTMLDialogElement>(null);
  const [focus, pick] = useState(0),
    [width, size] = useState(940),
    [compare, toggle] = useState(false);
  const cs = form.styles.map(
    (s, i) =>
      form.concepts?.find((x) => x.style === s) || {
        style: s,
        layout: ["split", "grid", "poster"][i],
        headline: form.product,
        action: "Explore",
        font: "Serif",
        palette: ["Sand", "Ice", "Ink"][i],
        sections: ["Overview", "Contact"],
        rationale: "",
      },
  );
  const c = cs[focus] || cs[0];
  return (
    <div className="showcase">
      <div className="row">
        <small>{website ? "Website templates" : "Visual themes"}</small>
        {cs.length > 1 && (
          <button aria-pressed={compare} onClick={() => toggle(!compare)}>
            Compare designs
          </button>
        )}
      </div>
      <div className={"concepts " + (compare ? "compareSites" : "")}>
        {cs.map((x, i) => (
          <div className="sample" key={x.style}>
            <button
              className="mock"
              aria-label={"Enlarge " + x.style}
              onClick={() => {
                pick(i);
                dialog.current?.showModal();
              }}
            >
              <Site c={x} form={form} />
            </button>
            <div className="row">
              <h3>{x.style}</h3>
              <button
                aria-label={"View full " + x.style}
                onClick={() => {
                  pick(i);
                  dialog.current?.showModal();
                }}
              >
                <Maximize2 />
              </button>
            </div>
            <small>
              {website ? x.layout : x.motif || "Colour study"} · {x.font} ·{" "}
              {x.palette}
            </small>
            <div className="swatch">
              {(palette[x.palette] || palette.Sand).map((t, n) => (
                <i
                  key={n}
                  style={{
                    background: [x.background, x.foreground, x.accent][n] || t,
                  }}
                />
              ))}
            </div>
            {compare && (
              <p>
                {website
                  ? x.sections.join(" → ")
                  : x.business
                    ? x.sections.join(" · ")
                    : x.palette}
              </p>
            )}
            {edit && <button onClick={() => edit(x)}>Edit design</button>}
            {change && (
              <div className="actions">
                {[
                  "Favourite",
                  "Palette",
                  "Typography",
                  ...(website ? ["Layout", "Navigation"] : ["Mood", "Motif"]),
                ].map((k) => (
                  <button
                    key={k}
                    aria-pressed={choices[k] === x.style}
                    onClick={() => {
                      const next = { ...choices };
                      if (next[k] === x.style) delete next[k];
                      else next[k] = x.style;
                      change(next);
                    }}
                  >
                    {choices[k] === x.style ? "✓ " : ""}
                    {k}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <dialog
        ref={dialog}
        aria-label={website ? "Website design preview" : "Visual theme preview"}
      >
        <div className="row">
          <strong>{c?.style} · illustrative concept</strong>
          <button
            aria-label="Close preview"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        <div className="actions">
          {cs.map((x, i) => (
            <button
              key={x.style}
              aria-pressed={c === x}
              onClick={() => pick(i)}
            >
              {x.style}
            </button>
          ))}
        </div>
        {website && (
          <div className="actions">
            {[
              ["Desktop", 940],
              ["Tablet", 700],
              ["Mobile", 355],
            ].map(([label, n]) => (
              <button
                key={label}
                aria-pressed={width === n}
                onClick={() => size(+n)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {c && (
          <div className="siteScroll">
            <div style={{ maxWidth: website ? width : 560, margin: "auto" }}>
              <Site c={c} form={form} full />
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
