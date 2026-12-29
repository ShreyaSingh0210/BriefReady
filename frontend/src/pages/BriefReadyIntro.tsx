import {
  animate,
  motion,
  useMotionValue,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { useEffect, useId, useState } from "react";
import Logo from "../components/layout/Logo";
import { ChevronsRight } from "lucide-react";

const titles = [
  "Objectives",
  "Scope",
  "Research",
  "Risks",
  "Summary",
  "Goals",
  "Insights",
  "Strategy",
  "Audience",
  "Budget",
  "Timeline",
  "Deliverables",
];
const end = 7.3;
const range = (t: number, start: number, stop: number) =>
  Math.max(0, Math.min(1, (t - start) / (stop - start)));
function ease(p: number) {
  return p * p * (3 - 2 * p);
}
const mix = (a: number, b: number, p: number) => a + (b - a) * p;
export function Sunset() {
  return (
    <div className="starfield" aria-hidden="true">
      <div className="sun" />
      <svg className="sky" viewBox="0 0 1280 720" preserveAspectRatio="none">
        <ellipse
          cx="645"
          cy="350"
          rx="480"
          ry="220"
          fill="none"
          stroke="var(--cream)"
          strokeOpacity=".31"
          strokeWidth="1"
        />
        <path
          fill="#ae83af"
          style={{ filter: "blur(2px)" }}
          d="M-8 438 Q56 402 120 482 Q172 456 221 512 Q295 485 334 543 Q377 513 430 562 Q484 505 547 554 Q598 517 653 545 Q726 509 760 554 Q814 497 893 535 Q948 463 1006 495 Q1050 424 1137 460 Q1198 381 1288 422 V730 H-8Z"
        />
        <path
          fill="#ecafa5"
          d="M0 487 Q69 464 121 538 Q203 493 270 574 Q326 550 392 603 Q457 548 523 596 Q558 557 640 587 Q709 547 781 599 Q861 540 927 567 Q983 494 1057 530 Q1119 455 1175 502 Q1210 442 1280 459 V720 H0Z"
        />
        <path
          fill="var(--blush)"
          d="M0 551 Q82 523 158 611 Q233 564 307 637 Q410 587 475 666 Q556 616 650 653 Q731 591 798 637 Q874 558 956 591 Q1020 518 1101 568 Q1183 478 1280 535 V720 H0Z"
        />
      </svg>
    </div>
  );
}

function Paper({ i, time }: { i: number; time: MotionValue<number> }) {
  const id = useId();
  const top = i === 11;
  const transform = useTransform(time, (t) => {
    const entry = 1 - Math.pow(1 - range(t, 0.012 * i, 0.8), 3);
    const turn = range(t, 0.8, 2.9);
    const gather = ease(range(t, 2.9, 3.6));
    const merge = ease(range(t, 3.6, 3.8));
    const slide = ease(range(t, 5, 5.9));
    const angle = (i * Math.PI) / 6 + turn * 4.3 + gather * 0.48;
    const depth = (Math.sin(angle) + 1) / 2;
    const dx = (1 - gather) * (5 + 480 * Math.cos(angle)) * mix(3.8, 1, entry);
    const dy =
      (1 - gather) * (-10 + 220 * Math.sin(angle)) * mix(4.8, 1, entry);
    const w = mix(mix(55, 130, depth), 130, gather);
    const h = mix(mix(70, 165, depth), 165, gather);
    const angleZ =
      mix(
        Math.cos(angle) * 15 + (1 - entry) * (i % 2 ? 75 : -75),
        (11 - i) * 0.55,
        gather,
      ) +
      5 * slide;
    const sx = mix(w, mix(260, 275, slide), merge) / 260;
    const sy = mix(h, mix(320, 370, slide), merge) / 320;
    return (
      "translate3d(calc(" +
      dx +
      " * var(--rx) + " +
      slide +
      " * var(--dest-x)),calc(" +
      dy +
      " * var(--ry) + " +
      slide +
      " * var(--dest-y)),0) rotate(" +
      angleZ +
      "deg) scale(" +
      sx +
      "," +
      sy +
      ")"
    );
  });
  const opacity = useTransform(time, (t) =>
    top ? 1 : 1 - ease(range(t, 3.6, 3.79)),
  );
  const merge = useTransform(time, [3.6, 3.8], [0, 1]);
  const fade = useTransform(time, [3.59, 3.71], [1, 0]);
  return (
    <motion.div className="orbitPaper" style={{ transform, opacity }}>
      {top && <motion.div className="pageEdges" style={{ opacity: merge }} />}
      <svg viewBox="0 0 260 320" preserveAspectRatio="none">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
            <stop stopColor="#ecdfc9" />
            <stop offset=".08" stopColor="var(--cream)" />
            <stop offset=".73" stopColor="#fffaf1" />
            <stop offset=".98" stopColor="#f8eedb" />
            <stop offset="1" stopColor="#efe3cc" />
          </linearGradient>
          <linearGradient id={id + "fill"} x2="0" y2="1">
            <stop stopColor="var(--coral)" stopOpacity=".38" />
            <stop offset="1" stopColor="var(--coral)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M10 2 Q128 6 250 2 Q258 2 258 10 L258 309 Q258 317 250 317 Q130 313 10 318 Q2 318 2 310 V10 Q2 2 10 2"
          fill={"url(#" + id + ")"}
          stroke="#fff6e6"
          strokeWidth="2"
        />
        <rect
          className="paperBand"
          x="29"
          y="33"
          width="36"
          height="7"
          rx="3.5"
          fill="var(--purple-500)"
        />
        <g
          className="paperBand"
          fontWeight="700"
          fontSize="27"
          letterSpacing="-.9"
          fill="var(--navy-900)"
        >
          <motion.text x="28" y="84" style={{ opacity: top ? fade : 1 }}>
            {titles[i]}
          </motion.text>
          {top && (
            <motion.text x="28" y="84" style={{ opacity: merge }}>
              Project Brief
            </motion.text>
          )}
        </g>
        {[200, 181, 199, 132].map((width, k) => (
          <rect
            className="paperBand"
            key={k}
            x="29"
            y={110 + k * 20}
            width={width}
            height="6"
            rx="3"
            fill="#c5c0ba"
          />
        ))}
        <path
          className="paperBand"
          d="M30 270 L68 241 96 252 134 220 166 236 202 206 230 193 V290 H30Z"
          fill={"url(#" + id + "fill)"}
        />
        <path
          className="paperBand"
          d="M30 270 L68 241 96 252 134 220 166 236 202 206 230 193"
          fill="none"
          stroke="var(--coral)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </motion.div>
  );
}

function useReveal(clock: MotionValue<number>, start: number, stop: number) {
  const opacity = useTransform(clock, (t) => ease(range(t, start, stop)));
  const filter = useTransform(opacity, [0, 1], ["blur(12px)", "blur(0px)"]);
  const y = useTransform(opacity, [0, 1], [10, 0]);
  return { opacity, filter, y };
}

export default function BriefReadyIntro({
  onCreateBrief,
}: {
  onCreateBrief: () => void;
}) {
  const [done, finish] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const time = useMotionValue(done ? end : 0);
  const brand = useReveal(time, 6, 6.6);
  const line = useReveal(time, 6.6, 7);
  const action = useReveal(time, 6.88, end);
  const visibility = useTransform(time, (t) =>
    t >= 6.05 ? "hidden" : "visible",
  );
  const skip = useTransform(time, [5.9, 6.05], [1, 0]);
  useEffect(() => {
    if (done) {
      time.jump(end);
      return;
    }
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const stop = () => {
      time.jump(end);
      finish(true);
    };
    const controls = animate(time, end, {
      duration: end,
      ease: "linear",
      onComplete: () => finish(true),
    });
    media.addEventListener("change", stop);
    return () => {
      controls.stop();
      media.removeEventListener("change", stop);
    };
  }, [done, time]);
  return (
    <main className={done ? "opening ready" : "opening"}>
      <div className="cinema" aria-hidden="true">
        <Sunset />
        {titles.map((title, i) => (
          <Paper key={title} i={i} time={time} />
        ))}
      </div>
      {!done && (
        <motion.button
          className="skip"
          style={{ opacity: skip, visibility }}
          onClick={() => {
            time.jump(end);
            finish(true);
          }}
        >
          Skip <ChevronsRight />
        </motion.button>
      )}
      <motion.div
        className="cta"
        style={
          { "--shade": brand.opacity } as import("framer-motion").MotionStyle
        }
      >
        <motion.div style={brand}>
          <Logo />
        </motion.div>
        <motion.p style={line}>Turn information into understanding.</motion.p>
        <motion.div style={action}>
          <button
            id="create"
            className="primary"
            disabled={!done}
            onClick={onCreateBrief}
          >
            Create Project Brief <ChevronsRight />
          </button>
        </motion.div>
      </motion.div>
    </main>
  );
}
