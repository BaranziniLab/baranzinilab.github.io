import { useEffect, useRef, useState } from 'react';
import { asset, useReducedMotion } from '../../lib';

const TEAM_HOLD_MS = 1150; // how long the focus rests on the team before the full group comes in

/**
 * The /about hero: a focus pull from the mate to the lab. At rest the mate is sharp and the team a
 * soft blur behind it; on hover (or a tap) the focus moves to the team, then the shot opens up to
 * the whole group. Leaving the photo (or a second tap) brings the mate back.
 *
 * photo: pages['/about'].heroImage = { src, alt, width, height, reveal: [mate, team] }. The final
 * group photo carries the alt text; the two lead-in frames are decorative. Without `reveal` this is
 * just the group photo.
 */
export function LabPhotoReveal({ photo }) {
  const [mate, team] = photo.reveal || [];
  const [stage, setStage] = useState(mate ? 'mate' : 'group');
  const timer = useRef(0);
  const reduced = useReducedMotion();

  useEffect(() => () => clearTimeout(timer.current), []);

  if (!mate) return <Frame stage="group" photo={photo} />;

  const reveal = () => {
    clearTimeout(timer.current);
    if (reduced || !team) return setStage('group');
    setStage('team');
    timer.current = setTimeout(() => setStage('group'), TEAM_HOLD_MS);
  };
  const reset = () => {
    clearTimeout(timer.current);
    setStage('mate');
  };

  return (
    <Frame
      stage={stage}
      photo={photo}
      mate={mate}
      team={team}
      // Mouse and pen: hover. Touch has no hover, so a tap toggles instead.
      onPointerEnter={(e) => e.pointerType !== 'touch' && reveal()}
      onPointerLeave={(e) => e.pointerType !== 'touch' && reset()}
      onClick={() => (stage === 'mate' ? reveal() : reset())}
    />
  );
}

function Frame({ stage, photo, mate, team, ...handlers }) {
  return (
    <figure className="lab-reveal" data-stage={stage} {...handlers}>
      <img
        className="lab-reveal__layer lab-reveal__group"
        src={asset(photo.src)}
        alt={photo.alt || ''}
        width={photo.width}
        height={photo.height}
        decoding="async"
      />
      {team ? (
        <img
          className="lab-reveal__layer lab-reveal__team"
          src={asset(team.src)}
          alt=""
          aria-hidden="true"
          width={team.width}
          height={team.height}
          decoding="async"
        />
      ) : null}
      {mate ? (
        <img
          className="lab-reveal__layer lab-reveal__mate"
          src={asset(mate.src)}
          alt=""
          aria-hidden="true"
          width={mate.width}
          height={mate.height}
          fetchPriority="high"
          decoding="async"
        />
      ) : null}
      {mate ? (
        <span className="lab-reveal__hint" aria-hidden="true">
          <span className="lab-reveal__hint-fine">Hover to meet the team</span>
          <span className="lab-reveal__hint-touch">Tap to meet the team</span>
        </span>
      ) : null}
    </figure>
  );
}

export default LabPhotoReveal;
