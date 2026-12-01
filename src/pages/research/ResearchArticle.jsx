import { useState } from 'react';
import { Button, Card, Icon, Img, Prose, SectionHeader, SmartLink } from '../../components';
import { asset, isExternal } from '../../lib/url.js';
import { truncate } from '../../lib/text.js';
import { captionText, firstSentence } from './researchContent.js';
import './ResearchArticle.css';

// Page-local building blocks for the research pages (overview + topic articles):
// an editorial article column with prose at a reading measure, section rules on each h2,
// figures on quiet plates with their captions, and a previous/next pager.

/** Figures at or under this size (px) count as "small": they may sit side by side. */
const SMALL = 480;
/** Tall figures are capped at this display height (px) so they never outgrow the screen. */
const MAX_HEIGHT = 620;
/** Small low-resolution figures may be shown up to this factor of their native width. */
const SMALL_UPSCALE = 1.5;
/** Figures at least this wide (px) link to the full-size file, so detail can be read on a phone. */
const ZOOM_MIN = 600;

export function isSmallFigure(figure) {
  return Boolean(figure.width && figure.height && figure.width <= SMALL && figure.height <= SMALL);
}

function displayMaxWidth(figure) {
  const { width: w, height: h } = figure;
  if (!w || !h) return null;
  const native = isSmallFigure(figure) ? w * SMALL_UPSCALE : w;
  return Math.round(Math.min(native, (MAX_HEIGHT * w) / h));
}

/** Link text with a trailing icon that never wraps onto a line of its own. */
export function TrailingIcon({ text, icon }) {
  const value = String(text ?? '');
  const at = value.lastIndexOf(' ');
  const head = at > 0 ? value.slice(0, at + 1) : '';
  const tail = at > 0 ? value.slice(at + 1) : value;
  return (
    <>
      {head}
      <span className="research-nowrap">
        {tail}
        {icon}
      </span>
    </>
  );
}

/** One figure: the image centred on a fill plate, the caption under it at a reading measure. */
export function ResearchFigure({ figure, fallbackAlt = '' }) {
  const [failed, setFailed] = useState(false);
  if (failed || !figure?.src) return null;
  const caption = figure.captionHtml;
  // Data alt first; otherwise the caption's first sentence; otherwise the section's name.
  const alt = figure.alt || (caption ? truncate(firstSentence(captionText(caption)), 160) : fallbackAlt);
  const max = displayMaxWidth(figure);
  const zoomable = (figure.width || 0) >= ZOOM_MIN;
  const image = (
    <Img
      src={figure.src}
      alt={alt}
      width={figure.width}
      height={figure.height}
      rounded="element"
      frame={false}
      imgClassName="research-figure__img"
      onError={() => setFailed(true)}
    />
  );
  return (
    <figure className="research-figure">
      <div className="research-figure__plate">
        <div className="research-figure__media" style={max ? { maxWidth: `${max}px` } : undefined}>
          {zoomable ? (
            <a className="research-figure__zoom" href={asset(figure.src)} target="_blank" rel="noopener noreferrer">
              {image}
              <span className="sr-only"> (open the full-size image in a new tab)</span>
            </a>
          ) : (
            image
          )}
        </div>
      </div>
      {caption ? <Prose as="figcaption" size="sm" html={caption} className="research-figure__caption" /> : null}
    </figure>
  );
}

/** Consecutive figures: small ones sit 2- or 3-up when there is room, others stack full width. */
export function FigureGroup({ items, fallbackAlt }) {
  if (items.length > 1 && items.every(isSmallFigure)) {
    const cols = Math.min(items.length, 3);
    return (
      <div className={`research-figures research-figures--${cols}`}>
        {items.map((figure) => (
          <ResearchFigure key={figure.src} figure={figure} fallbackAlt={fallbackAlt} />
        ))}
      </div>
    );
  }
  return items.map((figure) => <ResearchFigure key={figure.src} figure={figure} fallbackAlt={fallbackAlt} />);
}

function HeadingText({ text, href }) {
  if (!href) return text;
  const external = isExternal(href);
  return (
    <SmartLink to={href} className="research-article__heading-link">
      {external ? <TrailingIcon text={text} icon={<Icon name="external" size={18} className="research-article__heading-icon" />} /> : text}
      {external ? <span className="sr-only"> (opens in a new tab)</span> : null}
    </SmartLink>
  );
}

/** Renders parsed blocks (see researchContent.js) in order. */
export function ArticleBlocks({ blocks, fallbackAlt, context }) {
  return blocks.map((block, i) => {
    const key = `${block.type}-${i}`;
    switch (block.type) {
      case 'prose':
        return <Prose key={key} html={block.html} className="research-article__prose" />;
      case 'subhead': {
        const Tag = `h${block.level || 3}`;
        return (
          <Tag key={key} id={block.id} className="research-article__subhead">
            <span>
              <HeadingText text={block.text} href={block.href} />
            </span>
          </Tag>
        );
      }
      case 'figures':
        return <FigureGroup key={key} items={block.items} fallbackAlt={fallbackAlt} />;
      case 'cta':
        return (
          <p key={key} className="research-article__cta">
            <Button variant="ghost" to={block.href}>
              {block.label}
              {context ? <span className="sr-only"> about {context}</span> : null}
            </Button>
          </p>
        );
      default:
        return null;
    }
  });
}

/** An h2 section: section rule + title, then its blocks. */
export function ArticleSection({ section, fallbackAlt }) {
  return (
    <section className="research-article__section" aria-labelledby={section.id}>
      <SectionHeader as="h2" id={section.id} variant="title" title={<HeadingText text={section.text} href={section.href} />} />
      <div className="research-article__flow">
        <ArticleBlocks blocks={section.blocks} fallbackAlt={fallbackAlt ?? section.text} context={section.text} />
      </div>
    </section>
  );
}

/** Previous / next page in the Research section. */
export function TopicPager({ prev, next, label = 'Previous and next research pages' }) {
  if (!prev && !next) return null;
  return (
    <nav className="research-pager" aria-label={label}>
      {prev ? (
        <Card to={prev.href} className="research-pager__link research-pager__link--prev">
          <span className="research-pager__dir">
            <Icon name="arrow-left" size={14} className="research-pager__arrow" />
            Previous
          </span>
          <span className="research-pager__title">{prev.label}</span>
        </Card>
      ) : null}
      {next ? (
        <Card to={next.href} className="research-pager__link research-pager__link--next">
          <span className="research-pager__dir">
            Next
            <Icon name="arrow-right" size={14} className="research-pager__arrow" />
          </span>
          <span className="research-pager__title">{next.label}</span>
        </Card>
      ) : null}
    </nav>
  );
}
