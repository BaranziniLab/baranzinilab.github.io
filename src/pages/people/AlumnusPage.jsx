import { useParams } from 'react-router';
import { PageLayout, Prose, Portrait, Button, Icon, NotFoundPage, SmartLink } from '../../components';
import alumni from '../../data/alumni.json';
import { fieldValue } from './peopleUtils.js';
import './AlumnusPage.css';

// Route /alumni/:slug (original /node/<n>): the alumnus's fields as a definition list.
export default function AlumnusPage() {
  const { slug } = useParams();
  const index = alumni.findIndex((a) => a.slug === slug);
  const person = alumni[index];
  if (!person) return <NotFoundPage />;

  // Back to the page of the list this person is on (the list shows 30 per page).
  const listPage = Math.floor(index / 30) + 1;
  const backTo = listPage > 1 ? `/alumni?page=${listPage}` : '/alumni';

  const fields = Object.entries(person.fields || {}).filter(([, v]) => v != null && v !== '');
  const links = (person.links || []).filter((l) => l && l.href);

  return (
    <PageLayout title={person.name} kicker="Alumni" className="alumnus-page">
      <div className={`alumnus-page__body${person.photo ? ' alumnus-page__body--photo' : ''}`}>
        {person.photo ? (
          <div className="alumnus-page__photo">
            <Portrait src={person.photo} name={person.name} alt={person.photoAlt || person.name} eager />
          </div>
        ) : null}

        <div className="alumnus-page__main">
          {fields.length ? (
            <dl className="alumnus-page__fields">
              {fields.map(([label, value]) => (
                <div className="alumnus-page__field" key={label}>
                  <dt>{label}</dt>
                  <dd className={/year/i.test(label) ? 'num' : undefined}>{fieldValue(value)}</dd>
                </div>
              ))}
            </dl>
          ) : null}

          {person.html ? <Prose html={person.html} measure className="alumnus-page__bio" /> : null}

          {links.length ? (
            <ul className="alumnus-page__links">
              {links.map((l) => (
                <li key={l.href}>
                  <SmartLink to={l.href}>{l.label || l.href}</SmartLink>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>

      <div className="alumnus-page__back">
        <Button variant="ghost" to={backTo} arrow={false} icon={<Icon name="arrow-left" size={16} />}>
          Back to Alumni
        </Button>
      </div>
    </PageLayout>
  );
}
