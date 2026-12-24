'use client';

import { useCallback, useState } from 'react';

/** The Google profile photo, or the first letter of the name when there is no photo. */
export default function Avatar({ user, className = 'size-9' }) {
  const [broken, setBroken] = useState(null);
  const picture = user?.picture !== broken && user?.picture;
  // Catches a photo that failed before React was ready to hear about it.
  const check = useCallback((img) => {
    if (img?.complete && !img.naturalWidth) setBroken(img.getAttribute('src'));
  }, []);

  return (
    <span className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-tr from-glow to-[#c04dff] text-sm font-medium uppercase text-white ${className}`}>
      {picture ? (
        // Google rejects photo requests that say which site they come from.
        // eslint-disable-next-line @next/next/no-img-element
        <img ref={check} src={picture} alt="" referrerPolicy="no-referrer" onError={() => setBroken(picture)} className="size-full object-cover" />
      ) : (
        (user?.name || user?.email || '?')[0]
      )}
    </span>
  );
}
