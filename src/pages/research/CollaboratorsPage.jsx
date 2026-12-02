import { Icon, Img, PageLayout, Prose, Row, RowList } from '../../components';
import { isExternal } from '../../lib/url.js';
import pages from '../../data/pages.json';
import './CollaboratorsPage.css';

/** "imsms.org" from "http://imsms.org/?page_id=21". */
function hostOf(href) {
  if (!href || !isExternal(href)) return null;
  try {
    return new URL(href, 'https://example.invalid').hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

function imageOf(image, name) {
  if (!image) return undefined;
  if (typeof image === 'string') return { src: image, alt: name };
  return image.src ? { src: image.src, alt: image.alt || name, fit: 'contain' } : undefined;
}

/**
 * One collaborator: title (linked, new tab when external), the site's host, optional logo and text.
 * An external link ends in a small ↗ that stays at the right of the row on every width.
 */
function CollaboratorRow({ item }) {
  const href = item.link?.href;
  const label = item.link?.label;
  const external = href ? isExternal(href) : false;
  const host = hostOf(href);
  const showLabel = label && label !== item.title;
  const meta =
    host || showLabel ? (
      <>
        {showLabel ? <span>{label}</span> : null}
        {showLabel && host ? <span aria-hidden="true"> · </span> : null}
        {host ? <span>{host}</span> : null}
      </>
    ) : null;
  return (
    <Row
      href={href}
      titleAs="p"
      title={item.title}
      meta={meta}
      thumb={imageOf(item.image, item.title)}
      thumbSize="sm"
      aside={external ? <Icon name="external" size={18} className="collab-page__ext" /> : null}
      asideInline
      className="collab-page__row"
    >
      {item.html ? <Prose html={item.html} size="sm" /> : null}
    </Row>
  );
}

function Block({ block }) {
  if (block?.type === 'items' && block.items?.length) {
    return (
      <RowList className="collab-page__list" label="Collaborators">
        {block.items.map((item, i) => (
          <CollaboratorRow key={`${item.title}-${i}`} item={item} />
        ))}
      </RowList>
    );
  }
  if (block?.html) return <Prose html={block.html} measure="narrow" />;
  return null;
}

/**
 * /collaborators: lead and the group photo, then the collaborating groups as link rows
 * (pages['/collaborators'].blocks, placed before or after the page HTML per blocksPosition).
 * The sidebar starts beside the title, so the short page reads as one block.
 */
export default function CollaboratorsPage() {
  const page = pages['/collaborators'];
  const photo = page.heroImage;
  const html = String(page.html || '').trim();
  const blocks = (page.blocks || []).map((block, i) => <Block key={i} block={block} />);
  const blocksFirst = page.blocksPosition === 'before';

  return (
    <PageLayout
      title={page.title}
      lead={page.lead}
      sidebarStart="title"
      className="collab-page"
      hero={
        photo ? (
          <Img
            src={photo.src}
            alt={photo.alt || page.title}
            width={photo.width}
            height={photo.height}
            ratio="16/9"
            ratioSm="4/3"
            position="center 64%"
            rounded="surface"
            eager
            className="collab-page__photo"
          />
        ) : null
      }
    >
      <div className="collab-page__flow">
        {blocksFirst ? blocks : null}
        {html ? <Prose html={html} measure="narrow" /> : null}
        {blocksFirst ? null : blocks}
      </div>
    </PageLayout>
  );
}
