import { useMemo } from 'react';
import { PageLayout, Img, Prose, RowList, Row, SectionHeader, Icon } from '../../components';
import { site } from '../../lib/site.js';
import pages from '../../data/pages.json';
import { toCrumbs, hostOf, textOf, TrailingIcon } from './aboutUtils.jsx';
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
    heading: textOf(match[1]).replace(/[\s:]+$/, ''),
    links,
    after: html.slice(match.index + match[0].length).trim(),
  };
}

export default function AboutPage() {
  const page = pages['/about'];
  const { intro, heading, links, after } = useMemo(() => splitMembership(page.html), [page.html]);
  const hero = page.heroImage;

  return (
    <PageLayout
      title={page.title}
      lead={page.lead}
      breadcrumbs={toCrumbs(page.breadcrumbs)}
      className="about-page"
      hero={
        hero ? (
          <Img
            src={hero.src}
            alt={hero.alt || `${site.labName} members on a group hike`}
            ratio="21/8"
            ratioSm="4/3"
            position="center 12%"
            rounded="surface"
            eager
            className="about-page__hero"
          />
        ) : null
      }
    >
      {intro ? <Prose html={intro} className="about-page__intro" /> : null}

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
                  title={
                    <TrailingIcon
                      text={link.label}
                      className="about-page__nowrap"
                      icon={<Icon name="external" size={15} className="about-page__ext" />}
                    />
                  }
                  meta={hostOf(link.href)}
                  className="about-page__member"
                />
              ) : (
                <Row key={link.label} titleAs="p" title={link.label} className="about-page__member" />
              ),
            )}
          </RowList>
        </section>
      ) : null}

      {after ? <Prose html={after} className="about-page__after" /> : null}
    </PageLayout>
  );
}
