import { useParams } from 'react-router';
import { PageLayout, Prose, Button, Icon, NotFoundPage } from '../../components';
import { site } from '../../lib/site.js';
import jobs from '../../data/jobs.json';
import { slashBreaks } from './aboutUtils.jsx';
import './JobPage.css';

const ABOUT = site.nav.find((n) => n.href === '/about');
const OPENINGS = ABOUT?.children?.find((c) => c.href === '/openings');

/** "startDate" -> "Start date" for meta keys that arrive camel- or snake-cased. */
function labelOf(key) {
  const words = String(key)
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function metaEntries(meta) {
  if (!meta || typeof meta !== 'object') return [];
  return Object.entries(meta).filter(([, v]) => v != null && String(v).trim() !== '');
}

export default function JobPage() {
  const { slug } = useParams();
  const job = jobs.find((j) => j.slug === slug);
  if (!job) return <NotFoundPage />;

  const meta = metaEntries(job.meta);
  const email = job.contactEmail?.trim();

  return (
    <PageLayout
      title={slashBreaks(job.title)}
      docTitle={job.title}
      kicker={OPENINGS?.label ?? 'Openings'}
      lead={job.teaser || undefined}
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: ABOUT?.label ?? 'About Us', to: '/about' },
        { label: OPENINGS?.label ?? 'Openings', to: '/openings' },
        { label: job.title },
      ]}
      className="job-page"
    >
      {meta.length ? (
        <dl className="job-page__meta">
          {meta.map(([key, value]) => (
            <div key={key} className="job-page__meta-item">
              <dt>{labelOf(key)}</dt>
              <dd>{String(value)}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      <Prose html={job.html} measure className="job-page__body" />

      {email ? (
        <div className="job-page__apply">
          <Button href={`mailto:${email}`} icon={<Icon name="mail" size={16} />}>
            {email}
          </Button>
        </div>
      ) : null}
    </PageLayout>
  );
}
