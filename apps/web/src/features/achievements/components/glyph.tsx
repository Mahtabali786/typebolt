import type { RewardGlyph } from "@typinglab/shared";

/**
 * The symbols engraved on rewards, drawn on a 24×24 grid in one colour. Filled shapes use
 * `fill`; line work uses `stroke` at the same colour so every glyph reads at small sizes.
 */
export function Glyph({ glyph, color }: { glyph: RewardGlyph; color: string }) {
  const line = {
    fill: "none",
    stroke: color,
    strokeWidth: 2.2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  switch (glyph) {
    case "bolt":
      return <path d="M13.5 1.5 4 13.5h6.2L9 22.5l10-13h-6.4z" fill={color} />;
    case "target":
      return (
        <g>
          <circle cx="12" cy="12" r="9" {...line} />
          <circle cx="12" cy="12" r="5.2" {...line} />
          <circle cx="12" cy="12" r="1.9" fill={color} />
        </g>
      );
    case "wave":
      return (
        <g>
          <path d="M1.5 12c2.6-6 5.2-6 7.8 0s5.2 6 7.8 0 3.9-4.5 5.4-3" {...line} />
          <path d="M3 18.5h18M3 5.5h18" {...line} strokeWidth={1.4} opacity={0.55} />
        </g>
      );
    case "flame":
      return (
        <path
          d="M12.6 1.5c.6 4.2 6.4 6.3 6.4 12.3a7 7 0 0 1-14 0c0-3.4 2-5.6 3.3-7.4.2 3 1.2 4.4 2.4 4.6-.4-4.3.1-7 1.9-9.5zM12 21a3 3 0 0 0 3-3c0-2-1.6-3-2.4-4.6-.9 1.4-3.6 2.6-3.6 4.6a3 3 0 0 0 3 3z"
          fill={color}
          fillRule="evenodd"
        />
      );
    case "keys":
      return (
        <g fill={color}>
          <rect x="1.5" y="4" width="5.6" height="5" rx="1.3" />
          <rect x="9.2" y="4" width="5.6" height="5" rx="1.3" />
          <rect x="16.9" y="4" width="5.6" height="5" rx="1.3" />
          <rect x="4.4" y="10.6" width="5.6" height="5" rx="1.3" />
          <rect x="12.1" y="10.6" width="7.4" height="5" rx="1.3" />
          <rect x="4.4" y="17.2" width="15.2" height="3.6" rx="1.3" />
        </g>
      );
    case "flag":
      return (
        <g>
          <path d="M4.5 22V2.5" {...line} />
          <path
            d="M5.5 3h15v10.5h-15zM5.5 3h3.75v3.5H5.5zm7.5 0h3.75v3.5H13zM9.25 6.5H13V10H9.25zm7.5 0h3.75V10h-3.75zM5.5 10h3.75v3.5H5.5zm7.5 0h3.75v3.5H13z"
            fill={color}
            fillRule="evenodd"
          />
        </g>
      );
    case "crown":
      return (
        <g fill={color}>
          <path d="M2.5 7.5 7.4 12 12 3.5l4.6 8.5 4.9-4.5-1.7 11.5H4.2z" />
          <rect x="4.2" y="20" width="15.6" height="2.4" rx="1" />
        </g>
      );
    case "star":
      return (
        <path
          d="m12 1.8 3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3l-5.3-5 7.2-.9z"
          fill={color}
        />
      );
    case "book":
      return (
        <g>
          <path
            d="M12 6.2C9.8 4.4 6.6 3.9 2.5 4.3v14.5c4.1-.4 7.3.1 9.5 1.9 2.2-1.8 5.4-2.3 9.5-1.9V4.3c-4.1-.4-7.3.1-9.5 1.9z"
            fill={color}
          />
          <path d="M12 6.4v13.8" stroke="rgba(0,0,0,.35)" strokeWidth={1.4} />
        </g>
      );
    case "hourglass":
      return (
        <g>
          <path d="M5 2.5h14M5 21.5h14" {...line} />
          <path
            d="M6.5 2.5c0 5 5.5 6.4 5.5 9.5s-5.5 4.5-5.5 9.5h11c0-5-5.5-6.4-5.5-9.5s5.5-4.5 5.5-9.5"
            {...line}
          />
          <path
            d="M8.6 20.2c.7-2.4 2.6-3.4 3.4-4.3.8.9 2.7 1.9 3.4 4.3zM9.2 6.2h5.6c-.7 1.6-2.1 2.4-2.8 3.2-.7-.8-2.1-1.6-2.8-3.2z"
            fill={color}
          />
        </g>
      );
    case "calendar":
      return (
        <g>
          <rect x="2.5" y="4.5" width="19" height="17" rx="2.6" {...line} />
          <path d="M7.5 2v5M16.5 2v5M2.5 9.6h19" {...line} />
          <path d="m8 15.2 2.7 2.6 5.3-5.4" {...line} strokeWidth={2.6} />
        </g>
      );
    case "laurel":
      return (
        <g fill={color}>
          {[0, 1, 2, 3].map((index) => (
            <g key={index}>
              <ellipse
                cx={5.2 + index * 0.6}
                cy={18 - index * 4.2}
                rx="1.7"
                ry="3.2"
                transform={`rotate(${String(-35 + index * 12)} ${String(5.2 + index * 0.6)} ${String(18 - index * 4.2)})`}
              />
              <ellipse
                cx={18.8 - index * 0.6}
                cy={18 - index * 4.2}
                rx="1.7"
                ry="3.2"
                transform={`rotate(${String(35 - index * 12)} ${String(18.8 - index * 0.6)} ${String(18 - index * 4.2)})`}
              />
            </g>
          ))}
          <path d="m12 8.5 1.3 2.7 3 .4-2.2 2 .6 3-2.7-1.5-2.7 1.5.6-3-2.2-2 3-.4z" />
        </g>
      );
    case "gem":
      return (
        <g>
          <path d="M6.2 3h11.6l4.7 6.2L12 22 1.5 9.2z" fill={color} />
          <path
            d="M1.5 9.2h21M8.6 3 7 9.2 12 22l5-12.8L15.4 3"
            stroke="rgba(0,0,0,.3)"
            strokeWidth={1.1}
            fill="none"
          />
        </g>
      );
    case "chevrons":
      return (
        <g {...line} strokeWidth={2.8}>
          <path d="m4 9 8-5.5L20 9" />
          <path d="m4 15 8-5.5 8 5.5" />
          <path d="m4 21 8-5.5 8 5.5" />
        </g>
      );
    case "podium":
      return (
        <g fill={color}>
          <rect x="8.5" y="7.5" width="7" height="14.5" rx="1" />
          <rect x="1.5" y="12" width="6.4" height="10" rx="1" />
          <rect x="16.1" y="14.5" width="6.4" height="7.5" rx="1" />
          <path d="m12 1.2.9 1.9 2.1.3-1.5 1.5.4 2.1-1.9-1-1.9 1 .4-2.1-1.5-1.5 2.1-.3z" />
        </g>
      );
    case "spark":
      return (
        <g fill={color}>
          <path d="M12 1.5c.9 5.6 3.4 8.5 9 10.5-5.6 2-8.1 4.9-9 10.5-.9-5.6-3.4-8.5-9-10.5 5.6-2 8.1-4.9 9-10.5z" />
          <circle cx="19.5" cy="4.5" r="1.6" />
          <circle cx="4.5" cy="19.5" r="1.2" />
        </g>
      );
  }
}
