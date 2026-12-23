/** Portraits: every inhabitant has a face, drawn from their number. Same person, same face, on every screen. */
const SKIN = ['#f3cfb3', '#e8b792', '#d69c72', '#b97a52', '#8f5a3a', '#6b4029'],
  HAIR = ['#2a211d', '#4a3324', '#7a5232', '#a8793f', '#c9a25a', '#8c3f26', '#1d1f26'],
  GREY = ['#c9ccd0', '#a7abb1', '#e6e6e2'],
  CLOTH = ['#2f5fa8', '#b5473c', '#3f7f5c', '#d79a2b', '#6a4a86', '#3a4452', '#c96f8c', '#4f8f9c'],
  BACK = ['#dfe8f5', '#f3e6cf', '#e0eee3', '#f1dfe0', '#e6e2f1'];
/** Independent draws from one number. */
const draw = (id: number) => {
  let s = (id * 2654435761) % 2147483647 || 1;
  for (let i = 0; i < 4; i++) s = (s * 16807) % 2147483647;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
};
const pick = <T,>(l: readonly T[], r: number) => l[Math.min(l.length - 1, Math.floor(l.length * r))];

/** What sits behind the head, then over it. */
const LONG = [
  'M22 46C16 22 34 14 50 14s34 8 28 32c-1 12 4 22 2 34H20c-2-12 3-22 2-34Z',
  'M24 44C20 20 36 13 50 13s30 7 26 31c0 8 0 14-3 20H27c-3-6-3-12-3-20Z',
  'M50 4c7 0 11 4 11 9 12 4 17 15 15 32H24c-2-17 3-28 15-32 0-5 4-9 11-9Z',
];
const FRINGE = [
  'M27 42C27 24 38 18 50 18s23 6 23 24c-6-2-10-7-13-13-7 7-20 11-33 13Z',
  'M27 43C26 24 37 17 51 17s23 8 22 26c-3-8-7-12-12-14-11 3-27 2-34 14Z',
  'M27 40c0-16 10-23 23-23s23 7 23 23c-4-6-9-9-23-9s-19 3-23 9Z',
];
const SHORT = [
  'M27 41c-2-17 8-26 23-26s25 9 23 26c-3-4-4-9-6-12-8 2-24 2-34 0-3 3-4 8-6 12Z',
  'M27 40c-3-14 4-25 20-26 17-1 28 9 26 26-3-3-4-7-6-11-9-1-14-5-17-8-3 6-15 8-18 10-2 3-3 6-5 9Z',
  'M28 36c1-13 10-20 22-20s21 7 22 20c-4-6-11-9-22-9s-18 3-22 9Z',
];
export function Face({
  id,
  sex,
  age = 40,
  mood = 60,
  size = 84,
  name,
}: {
  id: number;
  sex: number;
  age?: number;
  mood?: number;
  size?: number;
  name?: string;
}) {
  const r = draw(id),
    skin = pick(SKIN, r()),
    dark = SKIN.indexOf(skin) > 3,
    young = pick(dark ? [HAIR[0], HAIR[6], HAIR[1]] : HAIR, r()),
    white = r() * 26 + 48,
    hair = age > white ? pick(GREY, r()) : young,
    cloth = pick(CLOTH, r()),
    cut = r(),
    front = r(),
    bald = !sex && age > 42 && r() < 0.35,
    beard = !sex && age > 21 && r() < 0.4,
    glasses = r() < (age > 50 ? 0.55 : 0.24),
    collar = r(),
    eye = 27 + r() * 4,
    // The corners of the mouth follow the mood.
    m = (Math.max(0, Math.min(100, mood)) - 48) * 0.13;
  return (
    <svg
      class="face"
      viewBox="0 0 100 100"
      width={size}
      height={size}
      role="img"
      aria-label={name ? `Portrait de ${name}` : 'Portrait'}
    >
      <circle cx="50" cy="50" r="50" fill={pick(BACK, r())} />
      <clipPath id={`f${id}`}>
        <circle cx="50" cy="50" r="50" />
      </clipPath>
      <g clip-path={`url(#f${id})`}>
        {sex === 1 && <path d={pick(LONG, cut)} fill={hair} />}
        <path d="M14 104c0-19 14-27 36-27s36 8 36 27Z" fill={cloth} />
        <path d="M41 62h18v15c0 6-18 6-18 0Z" fill={skin} />
        <path d="M41 68c6 5 12 5 18 0v4c-6 5-12 5-18 0Z" fill="#0002" />
        {collar < 0.4 ? (
          <path d="M39 77l11 11 11-11 5 3-16 17-16-17Z" fill="#fff" />
        ) : (
          collar < 0.6 && <path d="M37 78c4 8 22 8 26 0l3 2c-4 12-28 12-32 0Z" fill="#fff9" />
        )}
        <circle cx="27.5" cy="47" r="4.5" fill={skin} />
        <circle cx="72.5" cy="47" r="4.5" fill={skin} />
        <path d="M28 40c0-15 9-22 22-22s22 7 22 22c0 19-10 31-22 31S28 59 28 40Z" fill={skin} />
        {beard && (
          <path d="M28 46c1 17 9 27 22 27s21-10 22-27c-4 7-7 10-11 10-7-2-15-2-22 0-4 0-7-3-11-10Z" fill={hair} />
        )}
        {age > 58 && (
          <path d="M34 57q3 3 2 6M66 57q-3 3-2 6M40 27q10-3 20 0" stroke="#0003" stroke-width="1.2" fill="none" />
        )}
        <path d={sex ? pick(FRINGE, front) : pick(SHORT, front)} fill={hair} opacity={bald ? 0 : 1} />
        {bald && <path d="M27 47c-2-7 0-13 3-16 0 6 0 11-3 16ZM73 47c2-7 0-13-3-16 0 6 0 11 3 16Z" fill={hair} />}
        <g fill="#26221f">
          <ellipse cx={50 - eye / 3} cy="45" rx="2.3" ry="2.9" />
          <ellipse cx={50 + eye / 3} cy="45" rx="2.3" ry="2.9" />
        </g>
        <g stroke={age > white ? '#8b8f95' : young} stroke-width="2" stroke-linecap="round" fill="none">
          <path d={`M${46 - eye / 3} ${39 - m * 0.2}q4-2.4 8 0M${46 + eye / 3} ${39 - m * 0.2}q4-2.4 8 0`} />
        </g>
        <path d="M50 46l-2.6 7q2.6 1.6 5 .2" stroke="#0004" stroke-width="1.6" fill="none" stroke-linecap="round" />
        <path
          d={`M43 ${61 - m * 0.4}q7 ${m * 1.4} 14 0`}
          stroke={sex ? '#a8423f' : '#7d3f36'}
          stroke-width="2.4"
          fill="none"
          stroke-linecap="round"
        />
        {glasses && (
          <g stroke="#2b3140" stroke-width="1.7" fill="#ffffff30">
            <circle cx={50 - eye / 3} cy="45.5" r="7" />
            <circle cx={50 + eye / 3} cy="45.5" r="7" />
            <path d={`M${57 - eye / 3} 45q${eye / 3 - 7}-3 ${(eye / 3 - 7) * 2} 0`} fill="none" />
          </g>
        )}
      </g>
    </svg>
  );
}
