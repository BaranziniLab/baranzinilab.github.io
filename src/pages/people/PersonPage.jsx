import { useParams } from 'react-router';
import { PageLayout, Portrait, Prose, NotFoundPage, SmartLink, Icon } from '../../components';
import people from '../../data/people.json';
import PersonPublications from './PersonPublications.jsx';
import './PersonPage.css';

// Route /people/:slug (original /people/<slug>): portrait with position and contact facts beside it,
// the full bio, then every publication on the profile.
export default function PersonPage() {
  const { slug } = useParams();
  const person = people.find((p) => p.slug === slug);
  if (!person) return <NotFoundPage />;

  const email = person.contact?.email;
  const phone = person.contact?.phone;
  const links = (person.links || []).filter((l) => l && l.href);
  const pubCount = person.publicationList?.length || 0;

  // No department fact: everyone in the lab is in Neurology (owner's decision).
  const facts = [
    email && {
      label: 'Email',
      value: (
        <a className="person-page__contact" href={`mailto:${email}`}>
          <Icon name="mail" size={16} />
          <span>{email}</span>
        </a>
      ),
    },
    phone && {
      label: 'Phone',
      value: (
        <a className="person-page__contact" href={`tel:${String(phone).replace(/[^\d+]/g, '')}`}>
          <Icon name="phone" size={16} />
          <span>{phone}</span>
        </a>
      ),
    },
    pubCount && {
      label: 'Publications',
      value: (
        <a href="#publications" className="num">
          {pubCount} {pubCount === 1 ? 'publication' : 'publications'}
        </a>
      ),
    },
  ].filter(Boolean);

  return (
    <PageLayout title={person.name} docTitle={person.name} className="person-page">
      <div className="person-page__profile">
        <div className="person-page__photo">
          <Portrait
            src={person.photo}
            name={person.name}
            alt={person.photoAlt || person.name}
            position={person.photoPosition || undefined}
            eager
          />
        </div>

        <div className="person-page__facts">
          {person.position ? <p className="person-page__position">{person.position}</p> : null}
          {facts.length ? (
            <dl className="person-page__list">
              {facts.map((fact) => (
                <div className="person-page__fact" key={fact.label}>
                  <dt>{fact.label}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {links.length ? (
            <ul className="person-page__links">
              {links.map((l) => (
                <li key={l.href}>
                  <SmartLink to={l.href}>{l.label || l.href}</SmartLink>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>

      {person.bioHtml ? <Prose html={person.bioHtml} measure className="person-page__bio" /> : null}

      {pubCount ? <PersonPublications person={person} /> : null}
    </PageLayout>
  );
}
