import type { Pinned, Scene } from "@/content/board";

/*
 * the stand-ins for the board's photos until there are real ones: a soft
 * sky (the entry's tint) with a quiet silhouette on it. plain svg shapes,
 * nothing fetched. once an entry has an `image`, the photo is shown instead.
 */

const DARK = "rgb(20 24 36 / 0.42)";
const MID = "rgb(20 24 36 / 0.24)";
const LIGHT = "rgb(255 255 255 / 0.55)";

function Shapes({ scene }: { scene: Scene }) {
  switch (scene) {
    case "sea":
      return (
        <>
          <circle cx="70" cy="34" r="11" fill={LIGHT} />
          <path d="M0 62 Q25 58 50 62 T100 61 V100 H0Z" fill={MID} />
          <path d="M0 76 Q20 72 42 76 T100 75 V100 H0Z" fill={DARK} />
          <path d="M8 58 h14 l2 -6 h5 l1 6 h16 v4 h-38z" fill={DARK} />
        </>
      );
    case "cat":
      return (
        <>
          <ellipse cx="50" cy="80" rx="22" ry="17" fill={DARK} />
          <circle cx="50" cy="55" r="12" fill={DARK} />
          <path d="M40 50 l2 -12 l7 8z M53 46 l7 -8 l2 12z" fill={DARK} />
          <path
            d="M70 90 q16 -4 12 -22"
            stroke={DARK}
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
          />
          <rect x="0" y="94" width="100" height="6" fill={MID} />
        </>
      );
    case "tea":
      return (
        <>
          <ellipse cx="50" cy="80" rx="30" ry="6" fill={MID} />
          <path d="M39 40 h22 l-5 18 l5 20 h-22 l5 -20z" fill={LIGHT} />
          <path d="M41 60 h18 l2 17 h-22z" fill="rgb(150 50 20 / 0.55)" />
          <path
            d="M46 34 q-4 -6 1 -12 M54 34 q-4 -6 1 -12"
            stroke={LIGHT}
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
          />
        </>
      );
    case "ferry":
      return (
        <>
          <path d="M0 72 Q25 68 50 72 T100 71 V100 H0Z" fill={MID} />
          <path d="M18 60 h64 l-8 12 h-48z" fill={DARK} />
          <rect x="32" y="50" width="34" height="10" rx="1" fill={LIGHT} />
          <rect x="46" y="38" width="6" height="12" fill={DARK} />
          <circle cx="20" cy="24" r="1.4" fill={LIGHT} />
          <path
            d="M70 26 q4 -3 8 0 q4 -3 8 0"
            stroke={LIGHT}
            strokeWidth="1.5"
            fill="none"
          />
        </>
      );
    case "hills":
      return (
        <>
          <circle cx="28" cy="26" r="8" fill={LIGHT} />
          <path d="M0 70 L30 42 L52 62 L72 36 L100 66 V100 H0Z" fill={MID} />
          <path d="M66 42 L72 36 L78 43 L74 41 L70 44z" fill={LIGHT} />
          <path d="M0 84 Q40 70 100 82 V100 H0Z" fill={DARK} />
        </>
      );
    case "laptop":
      return (
        <>
          <rect x="22" y="30" width="56" height="36" rx="3" fill={LIGHT} />
          <rect
            x="26"
            y="34"
            width="48"
            height="28"
            rx="1.5"
            fill="rgb(30 40 80 / 0.55)"
          />
          <path
            d="M30 40 h16 M34 46 h22 M34 52 h12"
            stroke="rgb(140 180 255 / 0.9)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path d="M14 68 h72 l5 7 h-82z" fill={LIGHT} />
        </>
      );
    case "moon":
      return (
        <>
          <circle cx="72" cy="24" r="9" fill="rgb(255 240 200 / 0.8)" />
          <path
            d="M0 100 V70 h10 v-8 h8 v12 h10 v-20 h12 v24 h6 v-14 a10 10 0 0 1 20 0 v14 h6 v-30 h3 v30 h8 v-10 h17 V100Z"
            fill="rgb(10 12 24 / 0.6)"
          />
          <circle cx="20" cy="20" r="0.9" fill={LIGHT} />
          <circle cx="40" cy="12" r="0.7" fill={LIGHT} />
          <circle cx="54" cy="30" r="0.8" fill={LIGHT} />
        </>
      );
    case "tree":
      return (
        <>
          <rect x="47" y="56" width="6" height="34" fill={DARK} />
          <circle cx="50" cy="44" r="22" fill={MID} />
          <circle cx="40" cy="50" r="13" fill={MID} />
          <circle cx="62" cy="50" r="12" fill={MID} />
          <rect x="0" y="88" width="100" height="12" fill={DARK} />
        </>
      );
    case "bike":
      return (
        <>
          <circle
            cx="30"
            cy="66"
            r="15"
            stroke={DARK}
            strokeWidth="3"
            fill="none"
          />
          <circle
            cx="72"
            cy="66"
            r="15"
            stroke={DARK}
            strokeWidth="3"
            fill="none"
          />
          <path
            d="M30 66 L44 46 H64 L72 66 M44 46 L52 66 L64 46 M40 40 h10 M64 46 l-2 -8 h6"
            stroke={DARK}
            strokeWidth="3"
            fill="none"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <rect x="0" y="82" width="100" height="18" fill={MID} />
        </>
      );
    case "book":
      return (
        <>
          <path d="M50 36 L16 30 V74 L50 80z" fill={LIGHT} />
          <path d="M50 36 L84 30 V74 L50 80z" fill="rgb(255 255 255 / 0.7)" />
          <path
            d="M24 42 L42 45 M24 50 L42 53 M24 58 L38 60 M58 45 L76 42 M58 53 L76 50"
            stroke={MID}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </>
      );
  }
}

/** a stand-in photo, or the photo once there is one */
export function PhotoFill({ pin }: { pin: Pinned }) {
  if (pin.image)
    return (
      // biome-ignore lint/performance/noImgElement: a file from public/, shown at its own size in the card
      <img src={pin.image} alt="" draggable={false} />
    );
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      style={{
        background: `linear-gradient(${pin.tint[0]}, ${pin.tint[1]})`,
      }}
    >
      <Shapes scene={pin.scene} />
    </svg>
  );
}
