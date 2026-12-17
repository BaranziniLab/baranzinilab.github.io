import { Navigate, createBrowserRouter } from 'react-router';
import { Layout, NotFoundPage, RouteError } from './components';
import legacyRedirects from './data/legacy-redirects.json';
import { BASE } from './lib/url.js';
import { lazyPage } from './lib/lazyPage.js';

// Every page is its own chunk, loaded on first visit; lazyPage reloads a tab that outlived a deploy.
// Page agents replace the files' contents, never these paths. A new page = a new file + a route here
// + an entry in scripts/qa/routes.json.
const HomePage = lazyPage(() => import('./pages/home/HomePage.jsx'));
const AboutPage = lazyPage(() => import('./pages/about/AboutPage.jsx'));
const OpeningsPage = lazyPage(() => import('./pages/about/OpeningsPage.jsx'));
const JobPage = lazyPage(() => import('./pages/about/JobPage.jsx'));
const ContactPage = lazyPage(() => import('./pages/about/ContactPage.jsx'));
const TeamPage = lazyPage(() => import('./pages/people/TeamPage.jsx'));
const PersonPage = lazyPage(() => import('./pages/people/PersonPage.jsx'));
const AlumniPage = lazyPage(() => import('./pages/people/AlumniPage.jsx'));
const AlumnusPage = lazyPage(() => import('./pages/people/AlumnusPage.jsx'));
const LabPhotosPage = lazyPage(() => import('./pages/people/LabPhotosPage.jsx'));
const ResearchPage = lazyPage(() => import('./pages/research/ResearchPage.jsx'));
const ResearchTopicPage = lazyPage(() => import('./pages/research/ResearchTopicPage.jsx'));
const CollaboratorsPage = lazyPage(() => import('./pages/research/CollaboratorsPage.jsx'));
const ResourcesPage = lazyPage(() => import('./pages/resources/ResourcesPage.jsx'));
const PublicationsPage = lazyPage(() => import('./pages/resources/PublicationsPage.jsx'));
const PublicationPage = lazyPage(() => import('./pages/resources/PublicationPage.jsx'));
const NewsPage = lazyPage(() => import('./pages/news/NewsPage.jsx'));
const NewsArticlePage = lazyPage(() => import('./pages/news/NewsArticlePage.jsx'));
const SearchPage = lazyPage(() => import('./pages/search/SearchPage.jsx'));
const DesignPage = lazyPage(() => import('./pages/design/DesignPage.jsx'));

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
