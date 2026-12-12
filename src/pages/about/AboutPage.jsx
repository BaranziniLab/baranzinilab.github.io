import { useMemo } from 'react';
import { PageLayout, Prose, RowList, Row, SectionHeader, Icon, Img } from '../../components';
import pages from '../../data/pages.json';
import { stripHtml as textOf } from '../../lib';
import { toCrumbs, hostOf } from './aboutUtils.js';
import './AboutPage.css';

/**
 * Splits the About Us HTML into the intro prose and the "The Baranzini lab is a member of:" list,
 * so the list can be shown as link rows. Anything after the list is kept as prose.
 * If the HTML ever stops matching (no paragraph followed by a list), everything stays prose.
 */
function splitMembership(html = '') {
  const match = html.match(/<p>((?:(?!<\/p>)[\s\S])*)<\/p>\s*<ul>([\s\S]*?)<\/ul>/i);
  if (!match) return { intro: html, heading: null, links: [], after: '' };
  const links = [...match[2].matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map((li) => {
    const a = li[1].match(/<a\s[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/i);
    return a ? { href: a[1].trim(), label: textOf(a[2]) } : { href: null, label: textOf(li[1]) };
  });
  return {
    intro: html.slice(0, match.index).trim(),
    // Verbatim, colon included: the line introduces the list below it.
    heading: textOf(match[1]),
    links,
    after: html.slice(match.index + match[0].length).trim(),
  };
}

/**
 * /about: title and lead, the current lab group photo (pages['/about'].heroImage, shown whole at
 * its own proportions so nobody is cropped), then the intro line and the "member of" institutions
 * as external link rows. The old group photo stays retired (owner's decision).
 */
export default function AboutPage() {
  const page = pages['/about'];
  const { intro, heading, links, after } = useMemo(() => splitMembership(page.html), [page.html]);
  const photo = page.heroImage;

  return (
    <PageLayout
      title={page.title}
      lead={page.lead}
      breadcrumbs={toCrumbs(page.breadcrumbs)}
      className="about-page"
      hero={
        photo ? (
          <Img
            src={photo.src}
            alt={photo.alt || ''}
            width={photo.width}
            height={photo.height}
            rounded="surface"
            eager
            className="about-page__photo"
          />
        ) : null
      }
    >
      {intro ? <Prose html={intro} measure className="about-page__intro" /> : null}

      {links.length ? (
        <section className="about-page__members" aria-labelledby={heading ? 'about-members' : undefined}>
          {heading ? <SectionHeader id="about-members" title={heading} variant="title" /> : null}
          <RowList density="compact">
            {links.map((link) =>
              link.href ? (
                <Row
                  key={link.href}
                  href={link.href}
                  titleAs="p"
                  title={link.label}
                  meta={hostOf(link.href)}
                  aside={<Icon name="external" size={16} className="about-page__ext" />}
                  asideInline
                  className="about-page__member"
                />
              ) : (
                <Row key={link.label} titleAs="p" title={link.label} className="about-page__member" />
              ),
            )}
          </RowList>
        </section>
      ) : null}

      {after ? <Prose html={after} measure className="about-page__after" /> : null}
    </PageLayout>
  );
}
