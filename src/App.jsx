import { lazy } from 'react';
import { Navigate, createBrowserRouter } from 'react-router';
import { Layout, NotFoundPage, RouteError } from './components';
import legacyRedirects from './data/legacy-redirects.json';
import { BASE } from './lib/url.js';

// Every page is its own chunk, loaded on first visit. Page agents replace the files' contents,
// never these paths. A new page = a new file + a route here + an entry in scripts/qa/routes.json.
const HomePage = lazy(() => import('./pages/home/HomePage.jsx'));
const AboutPage = lazy(() => import('./pages/about/AboutPage.jsx'));
const OpeningsPage = lazy(() => import('./pages/about/OpeningsPage.jsx'));
const JobPage = lazy(() => import('./pages/about/JobPage.jsx'));
const ContactPage = lazy(() => import('./pages/about/ContactPage.jsx'));
const TeamPage = lazy(() => import('./pages/people/TeamPage.jsx'));
const PersonPage = lazy(() => import('./pages/people/PersonPage.jsx'));
const AlumniPage = lazy(() => import('./pages/people/AlumniPage.jsx'));
const AlumnusPage = lazy(() => import('./pages/people/AlumnusPage.jsx'));
const LabPhotosPage = lazy(() => import('./pages/people/LabPhotosPage.jsx'));
const ResearchPage = lazy(() => import('./pages/research/ResearchPage.jsx'));
const ResearchTopicPage = lazy(() => import('./pages/research/ResearchTopicPage.jsx'));
const CollaboratorsPage = lazy(() => import('./pages/research/CollaboratorsPage.jsx'));
const ResourcesPage = lazy(() => import('./pages/resources/ResourcesPage.jsx'));
const PublicationsPage = lazy(() => import('./pages/resources/PublicationsPage.jsx'));
const PublicationPage = lazy(() => import('./pages/resources/PublicationPage.jsx'));
const NewsPage = lazy(() => import('./pages/news/NewsPage.jsx'));
const NewsArticlePage = lazy(() => import('./pages/news/NewsArticlePage.jsx'));
const NewsEventsPage = lazy(() => import('./pages/news/NewsEventsPage.jsx'));
const SearchPage = lazy(() => import('./pages/search/SearchPage.jsx'));
const DesignPage = lazy(() => import('./pages/design/DesignPage.jsx'));

// Old Drupal paths (/node/36, /lab-team-view, /publications/nature-medicine …) redirect to their
// new homes. Static paths outrank dynamic ones (/publications/:slug), so these always win.
const legacyRoutes = Object.entries(legacyRedirects)
  .filter(([from]) => from.startsWith('/') && !/[?#*:]/.test(from))
  .map(([from, to]) => ({ path: from, element: <Navigate to={to} replace /> }));

export const routes = [
  {
    path: '/',
    element: <Layout />,
    children: [
      {
        // Pathless route: page errors render inside the shell instead of replacing it.
        errorElement: <RouteError />,
        children: [
          { index: true, element: <HomePage /> },

          { path: 'about', element: <AboutPage /> },
          { path: 'openings', element: <OpeningsPage /> },
          { path: 'openings/:slug', element: <JobPage /> },
          { path: 'contact', element: <ContactPage /> },

          { path: 'people', element: <TeamPage /> },
          { path: 'people/:slug', element: <PersonPage /> },
          { path: 'alumni', element: <AlumniPage /> },
          { path: 'alumni/:slug', element: <AlumnusPage /> },
          { path: 'lab-photos', element: <LabPhotosPage /> },

          { path: 'research', element: <ResearchPage /> },
          { path: 'research/genetics', element: <ResearchTopicPage /> },
          { path: 'research/immunology', element: <ResearchTopicPage /> },
          { path: 'research/data-science', element: <ResearchTopicPage /> },
          { path: 'collaborators', element: <CollaboratorsPage /> },

          { path: 'resources', element: <ResourcesPage /> },
          { path: 'publications', element: <PublicationsPage /> },
          { path: 'publications/:slug', element: <PublicationPage /> },

          { path: 'news', element: <NewsPage /> },
          { path: 'news/:slug', element: <NewsArticlePage /> },
          { path: 'news-events', element: <NewsEventsPage /> },

          { path: 'search', element: <SearchPage /> },
          { path: 'design', element: <DesignPage /> }, // living design-system reference (unlinked)

          ...legacyRoutes,

          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
];

export const router = createBrowserRouter(routes, { basename: BASE || undefined });
