import { Portrait } from '../../components';
import { portraitFraming } from './peopleUtils.js';
import './PersonPortrait.css';

/**
 * A lab member's Portrait with the per-person framing from peopleUtils (team list and profile).
 * A zoomed photo sits in a clipping frame with the same corner radius, so the box, its ratio and
 * the layout around it do not change.
 */
export default function PersonPortrait({ person, ratio, eager = false }) {
  const { position, zoom, origin } = portraitFraming(person);
  const portrait = (
    <Portrait
      src={person.photo}
      name={person.name}
      alt={person.photoAlt || person.name}
      position={position}
      ratio={ratio}
      eager={eager}
      className={zoom ? 'person-portrait__zoomed' : ''}
    />
  );
  if (!zoom) return portrait;
  return (
    <span className="person-portrait" style={{ '--portrait-zoom': zoom, '--portrait-origin': origin }}>
      {portrait}
    </span>
  );
}
