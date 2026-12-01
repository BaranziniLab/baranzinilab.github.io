import { PageLayout } from '../../components';
import { site } from '../../lib/site.js';

// TODO(page agent): replace this placeholder with the real home page (src/data/home.json):
// hero carousel (slides), intro headline + html, research figure, and the right-hand column
// (LatestNewsBlock, SupportBlock, JoinBlock, ResearchProjectsBlock). The home page is
// full-width: no PageLayout sidebar; compose its own two-column layout.
export default function HomePage() {
  return (
    <PageLayout title={site.labName} titleMuted={site.tagline} docTitle="" breadcrumbs={false} kicker="UCSF Department of Neurology" sidebar={false}>
      <p>This page is being rebuilt.</p>
    </PageLayout>
  );
}
