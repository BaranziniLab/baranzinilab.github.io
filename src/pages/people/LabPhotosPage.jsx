import { PageLayout, Prose, Img } from '../../components';
import pages from '../../data/pages.json';
import './LabPhotosPage.css';

// Original: /lab-photos (node/51), a three-photo slideshow with a title and caption per photo.
// Here every photo is shown at its own proportions (never cropped, never taller than the
// viewport), numbered "1 of 3" like the original slides: portraits sit beside their caption
// (top-aligned), landscapes run the full column with the caption below.
const page = pages['/lab-photos'];

function galleryImages(blocks = []) {
  return blocks.filter((b) => b && b.type === 'gallery').flatMap((b) => b.images || []);
}

function Photo({ image, index, count }) {
  const ratio = image.width && image.height ? image.width / image.height : 4 / 3;
  const orientation = ratio < 1 ? 'portrait' : 'landscape';
  const titleId = `lab-photo-${index + 1}`;
  return (
    <li className={`lab-photos-page__item lab-photos-page__item--${orientation}`}>
      <figure className="lab-photos-page__figure" aria-labelledby={image.title ? titleId : undefined}>
        <div className="lab-photos-page__frame" style={{ '--photo-ratio': ratio.toFixed(4) }}>
          <Img
            src={image.src}
            alt={image.alt || image.title || ''}
            width={image.width}
            height={image.height}
            ratio={image.width && image.height ? undefined : '4/3'}
            rounded
            eager={index === 0}
          />
        </div>
        <figcaption className="lab-photos-page__caption">
          <p className="lab-photos-page__count num">
            {index + 1} of {count}
          </p>
          {image.title ? (
            <h2 className="lab-photos-page__title" id={titleId}>
              {image.title}
            </h2>
          ) : null}
          {image.caption ? <p className="lab-photos-page__text">{image.caption}</p> : null}
        </figcaption>
      </figure>
    </li>
  );
}

export default function LabPhotosPage() {
  const images = galleryImages(page.blocks);
  const crumbs = (page.breadcrumbs || []).map((c) => ({ label: c.label, to: c.href }));
  const html = page.html ? <Prose html={page.html} measure className="lab-photos-page__intro" /> : null;
  const after = page.blocksPosition !== 'before';

  return (
    <PageLayout
      title={page.title}
      lead={page.lead || undefined}
      breadcrumbs={crumbs.length ? crumbs : undefined}
      className="lab-photos-page"
    >
      {after ? html : null}
      {images.length ? (
        <ol className="lab-photos-page__list" aria-label="Lab photos">
          {images.map((image, i) => (
            <Photo key={image.src} image={image} index={i} count={images.length} />
          ))}
        </ol>
      ) : null}
      {after ? null : html}
    </PageLayout>
  );
}
