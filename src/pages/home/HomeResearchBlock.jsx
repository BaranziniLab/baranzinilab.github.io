import { Button, Icon, Kicker, SmartLink } from '../../components';
import { site } from '../../lib';

/**
 * "Research Projects" for the home sidebar. Same markup as the shared ResearchProjectsBlock,
 * but "Learn more" is the primary button, as on the original home page.
 * (Shared request: a `ctaVariant` prop on ResearchProjectsBlock would make this file unnecessary.)
 */
export function HomeResearchBlock() {
  const { research } = site.sidebar;
  return (
    <section className="sidebar-block sidebar-card" aria-labelledby="home-research-title">
      <Kicker as="h2" id="home-research-title" className="sidebar-block__kicker">
        {research.title}
      </Kicker>
      {research.text ? <p className="sidebar-card__text">{research.text}</p> : null}
      <ul className="sidebar-links">
        {research.items.map((item) => (
          <li key={item.href}>
            <SmartLink to={item.href} className="sidebar-links__link">
              <span>{item.label}</span>
              <Icon name="arrow-right" size={14} className="sidebar-links__arrow" />
            </SmartLink>
          </li>
        ))}
      </ul>
      {research.cta ? (
        <div className="home-research__cta">
          <Button to={research.cta.href} size="md">
            {research.cta.label}
          </Button>
        </div>
      ) : null}
    </section>
  );
}

export default HomeResearchBlock;
