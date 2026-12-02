import { Button, Img, PageLayout, Prose } from '../../components';
import { currentChild, sectionForPath } from '../../lib';
import pages from '../../data/pages.json';
import './ResourcesPage.css';

const page = pages['/resources'];

/**
 * The kicker every sibling page carries above its H1. The default (the section name, "Resources")
 * would repeat this page's own title, so PageLayout hides it; this page's label in the section's
 * menu (site.json: "Overview") takes its place, so the H1 sits where it does on /publications.
 */
const navLabel = currentChild(sectionForPath('/resources'), '/resources')?.label;
const kicker = navLabel && navLabel.toLowerCase() !== String(page.title).toLowerCase() ? navLabel : undefined;

/** Anchor id for a tool title: "Domain Knowledge Score (DKS)" -> "domain-knowledge-score-dks". */
function anchorFor(title) {
  return String(title)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Image alt text in the data that is a file-page caption, not a description. */
const ALT_FIXES = {
  '/images/pages/neo4j-logo-color.png': 'Neo4j logo',
};

/**
 * Download links whose original address is gone, mapped to where the same file or site lives now.
 * - DKS.zip: the old Drupal file returns 404 (and an old-site URL is rewritten to an internal route,
 *   which the SPA answers with its own page). The Internet Archive holds the original file
 *   (application/zip, 12,971 bytes, same digest in every capture from 2015 to 2019).
 * - tkoi: the package site moved from broccolito.github.io/software/tkoi/ (now 404) to the
 *   BaranziniLab GitHub organization (github.com/broccolito/tkoi redirects to BaranziniLab/tkoi).
 */
const LINK_FIXES = {
  'https://baranzinilab.ucsf.edu/sites/baranzinilab.ucsf.edu/files/wysiwyg/DKS.zip':
    'https://web.archive.org/web/20180607232052/http://baranzinilab.ucsf.edu/sites/baranzinilab.ucsf.edu/files/wysiwyg/DKS.zip',
  'https://broccolito.github.io/software/tkoi/index.html': 'https://baranzinilab.github.io/tkoi/',
};

/**
 * Figures the original page shows that the data does not carry. The tkoi section had the package
 * logo (originally broccolito.github.io/software/tkoi/logo.png, now served from the moved package site).
 */
const IMAGE_ADDITIONS = {
  'Transcriptomic Knowledge-Graph Omics Integration for Human Pathway Analysis': {
    src: 'https://baranzinilab.github.io/tkoi/logo.png',
    alt: 'tkoi logo',
    width: 1024,
    height: 1024,
  },
};

function altFor(image, title) {
  if (ALT_FIXES[image.src]) return ALT_FIXES[image.src];
  const alt = (image.alt || '').trim();
  return alt && !/^file:|\.(png|jpe?g|gif|svg|webp)\b/i.test(alt) ? alt : title;
}

/** One tool: title, its full description (with every inline link), its download link and its figure. */
function ToolRow({ item }) {
  const id = anchorFor(item.title);
  const image = item.image?.src ? item.image : IMAGE_ADDITIONS[item.title] || null;
  const linkHref = item.link?.href ? LINK_FIXES[item.link.href] || item.link.href : null;
  const isLogo = Boolean(image && /logo/i.test(image.src));
  // A square mark (the tkoi fish) reads larger than a wordmark of the same width: keep it at the
  // original page's 177px.
  const isSquare = Boolean(isLogo && image.width && image.height && Math.abs(image.width / image.height - 1) < 0.1);
  const mediaClass = `resources-page__tool-media${isLogo ? ' resources-page__tool-media--logo' : ''}${
    isSquare ? ' resources-page__tool-media--square' : ''
  }`;
  return (
    <li className={`resources-page__tool${image ? ' resources-page__tool--media' : ''}`}>
      <article className="resources-page__tool-inner" aria-labelledby={`tool-${id}`}>
        <h2 className="resources-page__tool-title" id={`tool-${id}`}>
          {item.title}
        </h2>
        {image ? (
          <div className={mediaClass}>
            <Img
              src={image.src}
              alt={altFor(image, item.title)}
              width={image.width}
              height={image.height}
              fit="contain"
              rounded={false}
              frame={false}
            />
          </div>
        ) : null}
        <div className="resources-page__tool-body">
          <Prose html={item.html} className="resources-page__tool-prose" />
          {linkHref ? (
            <div className="resources-page__tool-action">
              <Button href={linkHref}>{item.link.label}</Button>
            </div>
          ) : null}
        </div>
      </article>
    </li>
  );
}

export default function ResourcesPage() {
  const hero = page.heroImage;
  const items = (page.blocks || []).filter((b) => b.type === 'items').flatMap((b) => b.items || []);

  return (
    <PageLayout
      title={page.title}
      kicker={kicker}
      lead={page.lead || undefined}
      className="resources-page"
      // Main-column width beside the sidebar: 2:1 keeps nearly all of the 1055 x 495 network image.
      hero={
        hero?.src ? (
          <Img src={hero.src} alt={hero.alt ?? ''} ratio="2/1" ratioSm="3/2" rounded="surface" eager />
        ) : null
      }
    >
      {page.html ? <Prose html={page.html} className="resources-page__intro" /> : null}
      {items.length ? (
        <ul className="resources-page__tools" aria-label="Tools">
          {items.map((item) => (
            <ToolRow key={item.title} item={item} />
          ))}
        </ul>
      ) : null}
    </PageLayout>
  );
}
