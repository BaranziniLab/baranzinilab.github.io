import { Button, Img, PageLayout, Prose } from '../../components';
import pages from '../../data/pages.json';
import './ResourcesPage.css';

const page = pages['/resources'];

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

function altFor(image, title) {
  if (ALT_FIXES[image.src]) return ALT_FIXES[image.src];
  const alt = (image.alt || '').trim();
  return alt && !/^file:|\.(png|jpe?g|gif|svg|webp)\b/i.test(alt) ? alt : title;
}

/** One tool: title, its full description (with every inline link), its download link and its figure. */
function ToolRow({ item }) {
  const id = anchorFor(item.title);
  const image = item.image?.src ? item.image : null;
  return (
    <li className={`resources-page__tool${image ? ' resources-page__tool--media' : ''}`}>
      <article className="resources-page__tool-inner" aria-labelledby={`tool-${id}`}>
        <h2 className="resources-page__tool-title" id={`tool-${id}`}>
          {item.title}
        </h2>
        {image ? (
          <div className={`resources-page__tool-media${/logo/i.test(image.src) ? ' resources-page__tool-media--logo' : ''}`}>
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
          {item.link?.href ? (
            <div className="resources-page__tool-action">
              <Button href={item.link.href}>{item.link.label}</Button>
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
      lead={page.lead || undefined}
      className="resources-page"
      hero={
        hero?.src ? (
          <Img src={hero.src} alt={hero.alt ?? ''} ratio="21/8" ratioSm="3/2" rounded="surface" eager />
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
