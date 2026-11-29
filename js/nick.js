/* Nick: one very red instructor, drawn once and reused (map marker, status chip, the big moment). */
(() => {
  const KFS = (window.KFS = window.KFS || {});

  const HEAD = `
    <g class="nick-steam">
      <circle class="nick-puff p1" cx="50" cy="40" r="9"/>
      <circle class="nick-puff p2" cx="100" cy="12" r="11"/>
      <circle class="nick-puff p3" cx="150" cy="40" r="9"/>
    </g>
    <g class="nick-head">
      <ellipse class="nick-skin" cx="57" cy="80" rx="9" ry="12"/>
      <ellipse class="nick-skin" cx="143" cy="80" rx="9" ry="12"/>
      <ellipse class="nick-skin" cx="100" cy="76" rx="43" ry="47"/>
      <path d="M56 72C49 30 75 20 102 22c31-3 52 16 42 52-5-11-10-20-15-27-17 10-46 12-65 8-3 5-6 11-8 17Z" fill="#1c1a1f"/>
      <path d="M69 66 92 77M131 66 108 77" stroke="#1c1a1f" stroke-width="6.5" stroke-linecap="round"/>
      <ellipse cx="82" cy="86" rx="3.8" ry="4.4" fill="#1c1a1f"/>
      <ellipse cx="118" cy="86" rx="3.8" ry="4.4" fill="#1c1a1f"/>
      <path d="M82 108q18-11 36 0q-18 8-36 0Z" fill="#fff8f0" stroke="#5a1220" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M91 104.500v7M100 103v9.500M109 104.500v7" stroke="#5a1220" stroke-width="1.6"/>
      <g class="nick-veins" fill="none" stroke="#9d0f28" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M121 37q7 2 5 9M139 37q-7 2-5 9M121 57q7-2 5-9M139 57q-7-2-5-9"/>
        <path d="M64 60l6-8 4 7 5-7"/>
        <path d="M61 96l8-3 2 7M139 96l-8-3-2 7"/>
      </g>
    </g>`;

  const BODY = `
    <ellipse cx="100" cy="262" rx="52" ry="7" fill="#1c1a1f" opacity=".22"/>
    <path d="M77 196 73 250h24l3-52Z" fill="#2b2933"/>
    <path d="M60 248h38v13H67a7 7 0 0 1-7-7Z" fill="#17151a"/>
    <g class="nick-foot">
      <path d="M102 198 104 250h24l-3-54Z" fill="#2b2933"/>
      <path d="M102 248h38a7 7 0 0 1 0 13h-38Z" fill="#17151a"/>
    </g>
    <path d="M51 206C48 150 66 127 100 127s52 23 49 79Z" fill="#5b252f"/>
    <path d="M85 128 100 152 115 128Z" fill="#f7f3ec"/>
    <path d="M69 124c0 22 62 22 62 0" fill="none" stroke="#17151a" stroke-width="5.500"/>
    <rect x="61" y="116" width="13" height="20" rx="5.500" fill="#17151a"/>
    <rect x="126" y="116" width="13" height="20" rx="5.500" fill="#17151a"/>
    <path d="M50 170c14-11 70-9 92 8l-5 17c-25-11-66-9-82-2Z" fill="#6c2d39"/>
    <path d="M150 170c-14-11-70-9-92 8l5 17c25-11 66-9 82-2Z" fill="#7d3745"/>
    <ellipse cx="59" cy="187" rx="10" ry="7.500" fill="#f0a787"/>
    <ellipse cx="141" cy="187" rx="10" ry="7.500" fill="#f0a787"/>`;

  /* variant: 'full' (whole figure) or 'head' (bust for chips and markers) */
  KFS.nickSVG = (variant = 'full', label = 'Cartoon of Nick the instructor, red-faced and steaming') => {
    const box = variant === 'head' ? '34 -6 132 138' : '0 -6 200 276';
    return `<svg class="nick nick-${variant}" viewBox="${box}" role="img" aria-label="${label}">${variant === 'full' ? BODY : ''}${HEAD}</svg>`;
  };
})();
