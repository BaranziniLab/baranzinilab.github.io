import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import {
  PageLayout,
  Headline,
  Kicker,
  SectionHeader,
  Button,
  Chip,
  ChipRow,
  Card,
  RowList,
  Row,
  Portrait,
  Img,
  Prose,
  Pagination,
  usePagination,
  EmptyState,
  SearchField,
  Select,
  Field,
  Breadcrumbs,
  LatestNewsBlock,
  ResearchProjectsBlock,
  JoinBlock,
  Icon,
  Reveal,
} from '../../components';
import { fold, slashBreaks } from '../../lib';
import './DesignPage.css';

// Living reference for the design system (route /design, not linked from the nav).
// Uses sample content only, so it never depends on the data files.
// ?layout=long shows PageLayout's long-title size; ?layout=content shows the sidebarStart="content"
// opt-out (full-measure header and hero, the sidebar level with the content).

const SWATCHES = [
  ['--navy', '#052049'],
  ['--blue', '#0F388A'],
  ['--cta', '#006BE9'],
  ['--cyan', '#178CCB'],
  ['--teal', '#16A0AC'],
  ['--teal-dark', '#14828C'],
  ['--ink', '#1D2433'],
  ['--muted', '#4F586B'],
  ['--subtle', '#5B6477'],
  ['--fill', '#F2F4F6'],
  ['--fill-strong', '#E6E9ED'],
  ['--wash-blue', '#E6EEF6'],
  ['--wash-cyan', '#E2F4FC'],
  ['--wash-teal', '#E8F6F8'],
  ['--line', '#E1E5EA'],
];

const SAMPLE_HTML = `
<p>Susceptibility to multiple sclerosis follows a complex pattern with a clear genetic component. Our lab is a member of the <a href="https://imsgc.net">International MS Genetics Consortium</a>, and you can read more on the <a href="/research">research overview</a>.</p>
<h2>GWAS of disease progression</h2>
<p>We are leading an IMSGC project to identify common variants associated with disease progression in 5000 patients with MS.</p>
<ul><li>Whole genome and exome sequencing</li><li>RNA-seq of specific cell populations</li><li>Pathway analysis of GWAS</li></ul>
<blockquote><p>Open science: we make all of our work available to the scientific community.</p></blockquote>
<h3>Selected datasets</h3>
<table><thead><tr><th>Cohort</th><th>Cases</th><th>Controls</th></tr></thead>
<tbody><tr><td>IMSGC discovery</td><td>47,429</td><td>68,374</td></tr><tr><td>Replication</td><td>14,802</td><td>26,703</td></tr></tbody></table>
<figure><img src="/images/home/baranzini.jpg" alt="Research areas of the lab" width="900" height="677"><figcaption>Genetics, immunology and data science meet in the lab’s work.</figcaption></figure>
<ol><li>Collect samples</li><li>Sequence</li><li>Analyse</li></ol>`;

const NARROW_HTML = `<p>Gene expression profiling is a powerful tool to understand the activation of cellular pathways and can be used to classify patients by severity, response to therapeutic drugs or disease subtype. We employ a variety of techniques to interrogate gene expression from blood, brain, and other cells or tissues of interest.</p>`;

const NEWS = [
  { title: 'Biorouter v1.94.6: a browser the agent can use', date: '2026-11-23', route: '/news/biorouter-v1-94-6-a-browser-the-agent-can-use', image: '/images/news/biorouter-v1-94-6.png' },
  { title: 'Supercharging large language models using the KG-RAG framework', date: '2024-09-22', route: '/news' },
  { title: 'National MS Society awards Dr. Sergio Baranzini the Barancik Prize for Innovation in MS Research', date: '2024-02-01', route: '/news', image: '/images/home/baranzini-home6.jpg' },
];

const PUBS = [
  { title: 'Use of animal models to understand CNS neuroimmunology - guidance from the International Society for Neuroimmunology White Paper Task Force.', journal: 'Nature reviews. Neurology', year: '2026' },
  { title: 'Myelin injury precedes axonal injury and symptomatic onset in multiple sclerosis.', journal: 'Nature medicine', year: '2025' },
  { title: 'An autoantibody signature predictive for multiple sclerosis.', journal: 'Nature medicine', year: '2024' },
  { title: 'Gut microbiome of multiple sclerosis patients and paired household healthy controls reveal associations with disease risk and course.', journal: 'Cell', year: '2022' },
  { title: 'The role of the gut microbiota in multiple sclerosis.', journal: 'Nature reviews. Neurology', year: '2022' },
  { title: 'Astrocyte-encoded positional cues maintain sensorimotor circuit integrity.', journal: 'Nature', year: '2014' },
];
const JOURNALS = [...new Set(PUBS.map((p) => p.journal))].sort();
const YEARS = [...new Set(PUBS.map((p) => p.year))].sort().reverse();

const LONG_TITLE = PUBS[0].title;
const SLASH_TITLE = 'Postdoctoral Fellow: Immunology/Microbiology/Molecular Biology';

const FAKE = Array.from({ length: 47 }, (_, i) => i + 1);

function Code({ children }) {
  return <pre className="design-page__code">{children}</pre>;
}

function FilterDemo() {
  const [q, setQ] = useState('');
  const [journal, setJournal] = useState('');
  const [year, setYear] = useState('');
  const items = useMemo(
    () =>
      PUBS.filter(
        (p) => (!q || fold(`${p.title} ${p.journal}`).includes(fold(q))) && (!journal || p.journal === journal) && (!year || p.year === year),
      ),
    [q, journal, year],
  );
  const reset = () => {
    setQ('');
    setJournal('');
    setYear('');
  };
  return (
    <>
      <div className="design-page__filters">
        <Field label="Title or journal" htmlFor="design-filter-q" className="design-page__filter-q">
          <SearchField
            id="design-filter-q"
            mode="filter"
            size="md"
            label={false}
            placeholder="Filter the sample list"
            value={q}
            onChange={setQ}
            aria-controls="design-filter-list"
          />
        </Field>
        <Select label="Journal" value={journal} onChange={setJournal} aria-controls="design-filter-list">
          <option value="">All journals</option>
          {JOURNALS.map((j) => (
            <option key={j} value={j}>
              {j}
            </option>
          ))}
        </Select>
        <Select label="Year" value={year} onChange={setYear} aria-controls="design-filter-list">
          <option value="">All years</option>
          {YEARS.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </Select>
      </div>
      <p className="design-page__meta design-page__status" aria-live="polite">
        {items.length} of {PUBS.length} publications
      </p>
      <div id="design-filter-list">
        {items.length ? (
          <RowList density="compact">
            {items.map((p) => (
              <Row key={p.title} eyebrow={p.journal} title={p.title} aside={<span className="num">{p.year}</span>} />
            ))}
          </RowList>
        ) : (
          <EmptyState
            title="No publications match"
            action={
              <Button variant="secondary" onClick={reset}>
                Clear filters
              </Button>
            }
          >
            Try another word, journal or year.
          </EmptyState>
        )}
      </div>
    </>
  );
}

export default function DesignPage() {
  const { page, pageCount, pageItems } = usePagination(FAKE, 10);
  const [params] = useSearchParams();
  const layout = params.get('layout');
  const contentStart = layout === 'content';

  return (
    <PageLayout
      title={layout === 'long' ? LONG_TITLE : 'Design system'}
      titleMuted={layout === 'long' ? undefined : 'Components in use'}
      docTitle="Design system"
      kicker="Reference"
      lead="Every token and component of the Baranzini Lab site on one page. Page code should look like the examples here."
      sidebarStart={contentStart ? 'content' : undefined}
      hero={
        <Img
          src="/images/home/baranzini-home6.jpg"
          alt="Two researchers talking at a lab bench"
          ratio={contentStart ? '21/8' : '2/1'}
          ratioSm="3/2"
          rounded="surface"
          position="center 30%"
          eager
          caption={
            contentStart
              ? 'The hero slot with sidebarStart="content": a full-measure image between the title and the columns.'
              : 'The hero slot: a main-column image with a clean caption, under the title and lead, beside the sidebar.'
          }
        />
      }
      sidebarBefore={
        <>
          <LatestNewsBlock items={NEWS} />
          <ResearchProjectsBlock />
        </>
      }
      sidebarOmit={['join']}
      className="design-page"
    >
      <section className="page-section">
        <SectionHeader title="Type" />
        <Headline as="p" first="Exploring the genetics" second="of complex diseases." />
        <div className="design-page__type">
          <Kicker>Kicker · latest news</Kicker>
          <p className="design-page__title">Title 44 / semibold / −0.02em</p>
          <p className="design-page__title design-page__title--long">Long title 34 / 1.18, on a 34ch measure</p>
          <h2 className="design-page__h2">Section title 24 / 32</h2>
          <h3 className="design-page__h3">Row and card title 17 / 24</h3>
          <p>Body 16 / 26. The Baranzini Lab studies the genetics and molecular mechanisms underlying complex diseases.</p>
          <p className="design-page__meta">Meta 13 / 20 · April 27, 2026 · By Wanjun Gu</p>
        </div>
        <div className="design-page__gap">
          <Headline as="p" size="title" first="Exploring the genetics and molecular mechanisms" second="underlying complex diseases." measure={24} />
          <Code>{'<Headline size="title" first={a} second={b} measure={24} />   // max-width 24ch (or "640px")'}</Code>
        </div>
      </section>

      <section className="page-section">
        <SectionHeader title="Colour" description="Navy is ink, teal is the accent, light blue is for buttons. Colour marks state, never decoration." />
        <ul className="design-page__swatches">
          {SWATCHES.map(([name, hex]) => (
            <li key={name}>
              <span className="design-page__swatch" style={{ background: `var(${name})` }} />
              <code>{name}</code>
              <span>{hex}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="page-section">
        <SectionHeader title="Buttons and chips" />
        <div className="cluster design-page__row">
          <Button to="/openings">Primary</Button>
          <Button variant="secondary" to="/contact">
            Secondary
          </Button>
          <Button variant="ghost" to="/research">
            Ghost action
          </Button>
          <Button variant="secondary" href="https://pubmed.ncbi.nlm.nih.gov/">
            PubMed
          </Button>
        </div>
        <div className="cluster design-page__row">
          <Button size="sm">Small primary</Button>
          <Button size="sm" variant="secondary">
            Small secondary
          </Button>
          <Button size="sm" variant="ghost" to="/news">
            All news
          </Button>
        </div>
        <ChipRow label="Example filters">
          <Chip active>All</Chip>
          <Chip onClick={() => {}} count={12}>
            Nature Medicine
          </Chip>
          <Chip to="/research/genetics">Genetics</Chip>
          <Chip size="sm">2024</Chip>
        </ChipRow>
        <Card className="design-page__gap" padding="md">
          <h3>On a filled surface</h3>
          <p>Inside a Card, an EmptyState or a sidebar card, secondary buttons, chips and fields rest on the page colour: a fill never sits on a fill.</p>
          <div className="cluster design-page__row design-page__row--flush">
            <Button variant="secondary" size="sm">
              Secondary
            </Button>
            <Chip onClick={() => {}}>Chip</Chip>
            <Chip active>Active</Chip>
          </div>
          <SearchField mode="filter" size="md" label="Sample field on a card" placeholder="Field on a card" />
        </Card>
      </section>

      <section className="page-section">
        <SectionHeader title="Cards" description="Standalone objects rest on a fill, with no outline and no shadow." />
        <div className="design-page__cards">
          <Card>
            <h3>Visit the lab</h3>
            <p>675 Nelson Rising Lane, San Francisco. Mission Bay campus.</p>
          </Card>
          <Card to="/research/immunology">
            <Kicker>Research</Kicker>
            <h3 className="design-page__card-title">Immunology</h3>
            <p>The gut microbiome and its role in multiple sclerosis.</p>
          </Card>
          <Card>
            <Kicker as="h3">Address</Kicker>
            <p className="design-page__card-text">A Kicker inside a Card keeps its own type: card styles apply to bare h2, h3 and p only.</p>
          </Card>
        </div>
      </section>

      <Reveal as="section" className="page-section">
        <SectionHeader title="Rows" link={{ to: '/news', label: 'All news' }} />
        <RowList>
          {NEWS.map((n) => (
            <Row key={n.title} to={n.route} title={n.title} meta={n.date} thumb={n.image ? { src: n.image, alt: '' } : undefined}>
              A short teaser of the news item in the muted ink, at most two or three lines long.
            </Row>
          ))}
        </RowList>
        <RowList density="compact" className="design-page__gap">
          <Row
            to="/publications"
            eyebrow="Nature Medicine"
            title="Female-enriched Eggerthella lenta drives neuroinflammation and IFN-γ via host receptor TLR2."
            meta="Rock RR, Alexander M, Noecker C, Trepka KR, Baranzini SE, Turnbaugh PJ"
            aside={<span className="num">2026</span>}
          />
          <Row
            to="/people"
            title="Sara Smith"
            meta="Bioinformatics Graduate Student · 2023"
            thumb={{ name: 'Sara Smith' }}
            thumbShape="circle"
            thumbSize="sm"
          />
          <Row
            to="/people/gianmarco-bellucci-md"
            title="Gianmarco Bellucci, MD, PhD"
            meta="thumb.position = people[].photoPosition ('2% 50%'), circle"
            thumb={{ name: 'Gianmarco Bellucci, MD, PhD', src: '/images/people/gianmarco-bellucci-md.jpg', position: '2% 50%' }}
            thumbShape="circle"
            thumbSize="sm"
          />
          <Row
            to="/people/gianmarco-bellucci-md"
            title="Gianmarco Bellucci, MD, PhD"
            meta="The same photo without a position: the centre of the frame"
            thumb={{ name: 'Gianmarco Bellucci, MD, PhD', src: '/images/people/gianmarco-bellucci-md.jpg' }}
            thumbShape="circle"
            thumbSize="sm"
          />
          <Row
            to="/people/gianmarco-bellucci-md"
            title="Gianmarco Bellucci, MD, PhD"
            meta="Square thumb with thumb.position"
            thumb={{ src: '/images/people/gianmarco-bellucci-md.jpg', alt: '', position: '2% 50%' }}
            thumbShape="square"
            thumbSize="sm"
          />
          <Row to="/openings" title={SLASH_TITLE} meta="String titles wrap after each slash" aside={<Icon name="arrow-right" size={16} />} asideInline />
          <Row
            href="https://imsgc.net"
            title="International MS Genetics Consortium"
            meta="asideInline keeps a small trailing icon at the right on phones"
            aside={<Icon name="external" size={16} />}
            asideInline
          />
        </RowList>
      </Reveal>

      <section className="page-section">
        <SectionHeader title="Filters and fields" description="SearchField in filter mode, Select and Field: 40px controls on the fill, for in-page list filters." />
        <FilterDemo />
        <Code>{`<Field label="Title or journal" htmlFor="q">
  <SearchField id="q" mode="filter" size="md" label={false} value={q} onChange={setQ} />
</Field>
<Select label="Journal" value={journal} onChange={setJournal}>…options</Select>`}</Code>
      </section>

      <section className="page-section">
        <SectionHeader title="Portraits and images" />
        <div className="design-page__portraits">
          <Portrait src="/images/home/baranzini-home6.jpg" name="Sergio Baranzini" ratio="4/5" />
          <Portrait name="Gianmarco Bellucci" ratio="4/5" />
          <Portrait name="Hope Giron" shape="circle" />
        </div>
        <div className="design-page__gap">
          <Img src="/images/home/baranzini-home6.jpg" alt="Two researchers at a lab bench" ratio="16/9" caption="Images sit in fixed-ratio boxes with a clean caption below." credit="UCSF" />
        </div>
        <div className="design-page__images design-page__gap">
          <div>
            <Img
              src="/images/news/img-9568-0.png"
              alt="MS Virtual 2020, 8th Joint ACTRIMS-ECTRIMS Meeting, September 11–13"
              width={232}
              height={60}
              natural
              caption="natural: a 232 × 60 logo at its own size, never enlarged."
            />
          </div>
          <div>
            <Img
              src="/images/pages/spoke-0.jpg"
              alt="SPOKE knowledge graph: node and relationship types"
              width={800}
              height={620}
              blend
              caption="blend: the figure’s white takes the fill of its frame."
            />
          </div>
        </div>
        <div className="design-page__images design-page__images--cq design-page__gap">
          <div>
            <Img
              src="/images/home/baranzini-home6.jpg"
              alt="Two researchers at a lab bench"
              ratio="16/9"
              ratioSm="1/1"
              ratioSmBy="container"
              ratioSmAt={480}
              caption="ratioSmBy container: 1/1 here, because this column is under 480px, at any window width."
            />
          </div>
          <div>
            <Img
              src="/images/home/baranzini-home6.jpg"
              alt="Two researchers at a lab bench"
              ratio="16/9"
              ratioSm="1/1"
              caption="Default ratioSm: follows the window (≤ 640px)."
            />
          </div>
        </div>
      </section>

      <section className="page-section">
        <SectionHeader title="Prose" description="HTML from the data files, sanitized, with internal links routed client-side." />
        <Prose html={SAMPLE_HTML} />
        <div className="design-page__gap">
          <Kicker>measure="narrow" · 68ch</Kicker>
          <Prose html={NARROW_HTML} measure="narrow" className="design-page__narrow" />
        </div>
      </section>

      <section className="page-section">
        <SectionHeader title="Page template" description="PageLayout options. The links below re-render this page with each one." />
        <ChipRow label="PageLayout variants">
          <Chip to="/design" active={layout !== 'long' && !contentStart}>
            Default
          </Chip>
          <Chip to="/design?layout=long" active={layout === 'long'}>
            Long title
          </Chip>
          <Chip to="/design?layout=content" active={contentStart}>
            Sidebar from the content
          </Chip>
        </ChipRow>
        <Code>{`<PageLayout title={pub.title} titleSize="long">             // auto above 70 characters
<PageLayout title="Openings" sidebarOmit={['join']}>        // 'nav' | 'support' | 'join'
<PageLayout … sidebarStart="content">                       // opt-out: sidebar from the content
<PageLayout … sidebarRule={false}>                          // stacked sidebar without its top rule`}</Code>
        <div className="design-page__gap design-page__crumbs">
          <Breadcrumbs
            label="Breadcrumb example"
            items={[
              { label: 'Home', to: '/' },
              { label: 'About Us', to: '/about' },
              { label: 'Openings', to: '/openings' },
              { label: SLASH_TITLE },
            ]}
          />
          <p className="design-page__meta">
            Separators trail their crumb; below 640px the current crumb is one line with an ellipsis (full text in its title).
          </p>
          <p className="design-page__slash">{slashBreaks('Immunology/Microbiology/Molecular Biology')}</p>
          <Code>{"import { slashBreaks } from '../../lib';   // <h3>{slashBreaks(title)}</h3>: wraps after each “/”"}</Code>
        </div>
      </section>

      <section className="page-section">
        <SectionHeader title="Sidebar blocks" description="Each block takes its heading id from useId, so two copies never share an id." />
        <div className="design-page__blocks">
          <ResearchProjectsBlock ctaVariant="primary" />
          <JoinBlock />
        </div>
        <Code>{`<ResearchProjectsBlock ctaVariant="primary" />   // 'ghost' | 'primary' | 'secondary'
<ResearchProjectsBlock ctaVariant="primary" ctaProps={{ size: 'sm' }} />`}</Code>
      </section>

      <section className="page-section">
        <SectionHeader title="Search, pagination, empty state" />
        <SearchField size="lg" />
        <RowList density="compact" className="design-page__gap">
          {pageItems.map((n) => (
            <Row key={n} title={`Item ${n}`} meta="Paged with ?page=" />
          ))}
        </RowList>
        <Pagination page={page} pageCount={pageCount} />
        <div className="design-page__gap">
          <EmptyState title="No publications match" action={<Button variant="secondary">Clear filters</Button>}>
            Try another journal or year.
          </EmptyState>
        </div>
      </section>
    </PageLayout>
  );
}
