import { useState } from 'react';
import type { FC } from 'react';
import { initials } from '../mapMarkers';

interface Props {
  name: string;
  avatar: string | null;
  className?: string;
}

/** Avatar de présence : photo du profil si elle se charge, sinon initiales. */
export const MapAvatar: FC<Props> = ({ name, avatar, className = 'h-10 w-10 text-[11px]' }) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showPhoto = Boolean(avatar) && failedSrc !== avatar;
  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-zinc-100 font-black text-zinc-900 dark:bg-zinc-800 dark:text-white ${className}`}
    >
      {showPhoto && avatar ? (
        <img src={avatar} alt="" className="h-full w-full object-cover" onError={() => setFailedSrc(avatar)} />
      ) : (
        <span>{initials(name)}</span>
      )}
    </span>
  );
};
