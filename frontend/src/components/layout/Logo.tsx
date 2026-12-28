import { useId } from "react";
export default function Logo() {
  const ice = useId();
  return (
    <div className="brand" aria-label="BriefReady" role="img">
      <svg aria-hidden="true" viewBox="0 0 88 80">
        <defs>
          <linearGradient id={ice} x1="0" y1="0" x2=".65" y2="1">
            <stop stopColor="#f2fdff" />
            <stop offset=".5" stopColor="#90eaff" />
            <stop offset="1" stopColor="#43bfff" />
          </linearGradient>
        </defs>
        <path
          fill={`url(#${ice})`}
          fillRule="evenodd"
          d="M18 14Q18 6 26 6H48C69 6 77 26 62 38C83 48 72 74 50 74H25Q18 74 18 67V59L33 53V61H50C61 61 62 47 51 46H48L18 56ZM33 19V35L50 31C57 29 55 19 48 19Z"
        />
        <path
          d="M19 49C-17 75 21 65 50 47S97 9 65 23"
          fill="none"
          stroke="#061428"
          strokeWidth="7"
        />
        <path
          className="orbitStroke"
          d="M18 49C-17 75 21 65 50 47S97 9 65 23"
          pathLength="1"
          fill="none"
          stroke={`url(#${ice})`}
          strokeLinecap="round"
          strokeWidth="3.2"
        />
        <circle
          cx="74"
          cy="33"
          r="6.3"
          fill="#ff244a"
          stroke="#061428"
          strokeWidth="2"
        />
        <circle cx="72.5" cy="31.5" r="1.6" fill="#ffc2cc" />
      </svg>
      Brief<b>Ready</b>
    </div>
  );
}
