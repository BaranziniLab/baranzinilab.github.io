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
  LatestNewsBlock,
  ResearchProjectsBlock,
  SupportBlock,
  Reveal,
} from '../../components';
import './DesignPage.css';

// Living reference for the design system (route /design, not linked from the nav).
// Uses sample content only, so it never depends on the data files.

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

const NEWS = [
  { title: 'BioRouter v1.60.0 released!', date: '2026-04-27', route: '/news', image: '/images/home/image001.png' },
  { title: 'Supercharging large language models using the KG-RAG framework', date: '2024-09-22', route: '/news' },
  { title: 'National MS Society awards Dr. Sergio Baranzini the Barancik Prize for Innovation in MS Research', date: '2024-02-01', route: '/news', image: '/images/home/baranzini-home6.jpg' },
];

const FAKE = Array.from({ length: 47 }, (_, i) => i + 1);

export default function DesignPage() {
  const { page, pageCount, pageItems } = usePagination(FAKE, 10);
  return (
    <PageLayout
      title="Design system"
      titleMuted="Components in use"
      kicker="Reference"
      lead="Every token and component of the Baranzini Lab site on one page. Page code should look like the examples here."
      hero={
        <Img
          src="/images/home/baranzini-home6.jpg"
          alt="Two researchers talking at a lab bench"
          ratio="21/8"
          ratioSm="3/2"
          rounded="surface"
          position="center 30%"
          eager
          caption="The hero slot: a full-measure image with a clean caption, between the title and the columns."
        />
      }
      sidebar={
        <>
          <LatestNewsBlock items={NEWS} />
          <ResearchProjectsBlock />
          <SupportBlock />
        </>
      }
      className="design-page"
    >
      <section className="page-section">
        <SectionHeader title="Type" />
        <Headline as="p" first="Exploring the genetics" second="of complex diseases." />
        <div className="design-page__type">
          <Kicker>Kicker · latest news</Kicker>
          <p className="design-page__title">Title 44 / semibold / −0.02em</p>
          <h2 className="design-page__h2">Section title 24 / 32</h2>
          <h3 className="design-page__h3">Row and card title 17 / 24</h3>
          <p>Body 16 / 26. The Baranzini Lab studies the genetics and molecular mechanisms underlying complex diseases.</p>
          <p className="design-page__meta">Meta 13 / 20 · April 27, 2026 · By Wanjun Gu</p>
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
            <h3 style={{ marginTop: 12 }}>Immunology</h3>
            <p>The gut microbiome and its role in multiple sclerosis.</p>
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
        </RowList>
      </Reveal>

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
      </section>

      <section className="page-section">
        <SectionHeader title="Prose" description="HTML from the data files, sanitized, with internal links routed client-side." />
        <Prose html={SAMPLE_HTML} />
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
