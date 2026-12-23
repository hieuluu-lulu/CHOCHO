/**
 * The picture on the postcard that ends the story: the banyan, the village gate and a dog asleep
 * in the evening light, behind the paddies. Drawn for this game; it says nothing the text beside
 * it does not say, so it is hidden from screen readers.
 */
export function PostcardPicture() {
  return (
    <svg className="postcard-picture" viewBox="0 0 240 150" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="postcard-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8fb7c9" />
          <stop offset="0.55" stopColor="#f6c98a" />
          <stop offset="1" stopColor="#f08f5e" />
        </linearGradient>
      </defs>
      <rect width="240" height="150" fill="url(#postcard-sky)" />
      <circle cx="150" cy="78" r="17" fill="#ffe9ad" />
      <path d="M0 86c30-16 52-14 80-4s52-14 88-6 50 2 72-6v40H0z" fill="#7f9c78" />
      <path d="M0 98h240v52H0z" fill="#8fae4e" />
      <path d="M0 104h240M0 112h240M0 122h240" stroke="#6d8c3d" strokeWidth="1.6" />
      <path d="M96 150c8-22 16-38 26-52h10c-2 18 2 34 12 52z" fill="#d9b27c" />
      {/* The village gate. */}
      <g stroke="#5b3a28" strokeWidth="1.6" strokeLinejoin="round">
        <path d="M100 62h8v38h-8zM144 62h8v38h-8z" fill="#ecd9b0" />
        <path d="M96 56h60v8H96z" fill="#ecd9b0" />
        <path d="M90 57c10-1 16-5 20-11h32c4 6 10 10 20 11z" fill="#b4523a" />
        <path d="M112 46c4-1 6-3 8-7h12c2 4 4 6 8 7z" fill="#b4523a" />
      </g>
      {/* The banyan with its hanging roots. */}
      <path
        d="M38 122c4-16 2-30 0-44h18c-2 14-2 30 6 44z"
        fill="#7a5238"
        stroke="#5b3a28"
        strokeWidth="1.6"
      />
      <path
        d="M10 62c-8-14 4-28 16-26 2-14 24-20 34-10 14-6 30 6 26 20 8 10-2 22-14 20-8 8-24 8-32 2-12 6-26 4-30-6z"
        fill="#4c7a45"
        stroke="#33552f"
        strokeWidth="1.6"
      />
      <path d="M26 68v26M70 66v30M64 68v18" stroke="#7a5238" strokeWidth="1.8" />
      {/* The list, pinned up for all to read. */}
      <g transform="rotate(-6 196 72)">
        <path d="M180 52h32v42h-32z" fill="#fffaec" stroke="#5b3a28" strokeWidth="1.6" />
        <path
          d="M185 62h20M185 69h22M185 76h16M185 83h20"
          stroke="#b08a5e"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <circle cx="196" cy="54" r="2.8" fill="#c8402f" />
      </g>
      {/* A dog, curled up and asleep. */}
      <g stroke="#5b3a28" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
        <path
          d="M176 132c-2-14 10-20 24-19 14 0 22 8 21 18 0 5-5 7-11 7h-26c-5 0-8-2-8-6z"
          fill="#d99a4e"
        />
        <path d="M176 131c-8-1-11-7-8-12 3-6 12-8 18-3 5 4 5 12-1 15z" fill="#e8b36c" />
        <path d="M171 114l-1-8 7 5zM183 113l5-6 1 9z" fill="#b8763a" />
        <path d="M172 121q2 2 4 0" fill="none" />
        <path d="M216 135c-10 5-22 5-34 2" fill="none" />
      </g>
      <text x="182" y="104" fontSize="11" fill="#5b3a28" fontWeight="700">
        z
      </text>
      <text x="190" y="98" fontSize="8" fill="#5b3a28" fontWeight="700">
        z
      </text>
    </svg>
  );
}
