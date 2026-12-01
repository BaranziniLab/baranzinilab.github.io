import { Link } from 'react-router';
import { PageLayout, Portrait, Chip, Button } from '../../components';
import people from '../../data/people.json';
import { departmentOf, teaserOf } from './peopleUtils.js';
import './TeamPage.css';

// Original: /lab-team-view ("Lab Team"). One hairline row per member, in data order. Every
// portrait shares one column so names and bios align; the PI's (sticky) is taller (4:5).
const members = people.filter((p) => p.onTeamPage !== false);

function MemberRow({ person }) {
  const department = departmentOf(person);
  const teaser = teaserOf(person);
  const featured = Boolean(person.sticky);
  return (
    <li className={`team-page__member${featured ? ' team-page__member--featured' : ''}`}>
      {/* The portrait repeats the name link for pointer users; keyboard and screen readers use the name. */}
      <Link to={person.route} className="team-page__photo" tabIndex={-1} aria-hidden="true">
        <Portrait
          src={person.photo}
          name={person.name}
          alt={person.photoAlt || person.name}
          position={person.photoPosition || undefined}
          ratio={featured ? '4/5' : '1/1'}
          eager={featured}
        />
      </Link>

      <div className="team-page__head">
        <h2 className="team-page__name">
          <Link to={person.route}>{person.name}</Link>
        </h2>
        {person.position ? <p className="team-page__position">{person.position}</p> : null}
        {department ? (
          <p className="team-page__dept">
            <span className="sr-only">Department: </span>
            <Chip size="sm">{department}</Chip>
          </p>
        ) : null}
      </div>

      {teaser ? (
        <div className="team-page__text">
          <p className="team-page__teaser">{teaser}</p>
          <Button variant="ghost" to={person.route} className="team-page__more">
            Read full bio<span className="sr-only"> of {person.name}</span>
          </Button>
        </div>
      ) : null}
    </li>
  );
}

export default function TeamPage() {
  return (
    <PageLayout title="Lab Team" className="team-page">
      <ul className="team-page__list" aria-label="Current lab members">
        {members.map((person) => (
          <MemberRow key={person.slug} person={person} />
        ))}
      </ul>
    </PageLayout>
  );
}
