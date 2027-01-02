import { Navigate, Route, Routes, useLocation } from "react-router-dom";

import { SiteLayout } from "./components/SiteLayout";
import AnalyticsTracker from "./components/analytics/AnalyticsTracker";

import HomePage from "../pages/HomePage";
import SimplePage from "../pages/SimplePage";

import AboutPage from "../pages/AboutPage";
import NeighbourhoodPage from "../pages/NeighbourhoodPage";
import CommunityMapPage from "../pages/CommunityMapPage";
import GalleryPage from "../pages/GalleryPage";
import LocalBusinessesPage from "../pages/LocalBusinessesPage";
import BusinessCategoryPage from "../pages/BusinessCategoryPage";
import BusinessProfilePage from "../pages/BusinessProfilePage";

import AdminLoginPage from "../pages/admin/AdminLoginPage";
import AdminDashboardPage from "../pages/admin/AdminDashboardPage";
import AdministratorsPage from "../pages/admin/AdministratorsPage";
import NewsManagementPage from "../pages/admin/NewsManagementPage";
import MediaLibraryPage from "../pages/admin/MediaLibraryPage";
import HomepageMediaManagerPage from "../pages/admin/HomepageMediaManagerPage";
import EventsManagementPage from "../pages/admin/EventsManagementPage";

import ProtectedAdminRoute from "./components/admin/ProtectedAdminRoute";
import AdminLayout from "./components/admin/AdminLayout";

import CommunityFacilitiesPage from "../pages/CommunityFacilitiesPage";
import ParksAndRecreationPage from "../pages/ParksAndRecreationPage";
import CommunityNewsPage from "../pages/CommunityNewsPage";
import CommunityNewsArticlePage from "../pages/CommunityNewsArticlePage";
import CommunityEventsPage from "../pages/CommunityEventsPage";
import CommunityEventDetailPage from "../pages/CommunityEventDetailPage";
import BusinessesManagementPage from "../pages/admin/BusinessesManagementPage";
import BusinessFormPage from "../pages/admin/BusinessFormPage";
import BusinessCategoriesPage from "../pages/admin/BusinessCategoriesPage";
import OrganisationsManagementPage from "../pages/admin/OrganisationsManagementPage";
import OrganisationFormPage from "../pages/admin/OrganisationFormPage";
import CommunityOrganisationsPage from "../pages/CommunityOrganisationsPage";
import CommunityOrganisationProfilePage from "../pages/CommunityOrganisationProfilePage";

export default function App() {
  const location = useLocation();

  return (
    <div key={location.key} className="page-transition">
      <Routes location={location}>
        {/* Public website */}
        <Route element={<SiteLayout />}>
          <Route element={<AnalyticsTracker />}>
            <Route path="/" element={<HomePage />} />

            {/* Discover */}
            <Route path="/about" element={<AboutPage />} />
            <Route path="/neighbourhood" element={<NeighbourhoodPage />} />
            <Route path="/map" element={<CommunityMapPage />} />
            <Route path="/gallery" element={<GalleryPage />} />

            {/* Explore */}
            <Route path="/local-businesses" element={<LocalBusinessesPage />} />

            <Route
              path="/local-businesses/:categoryId"
              element={<BusinessCategoryPage />}
            />

            <Route
              path="/local-businesses/:categoryId/:businessSlug"
              element={<BusinessProfilePage />}
            />

            <Route
              path="/community-facilities"
              element={<CommunityFacilitiesPage />}
            />

            <Route
              path="/parks-recreation"
              element={<ParksAndRecreationPage />}
            />

            <Route
              path="/explore"
              element={
                <SimplePage
                  eyebrow="Explore"
                  title="Discover what’s around you."
                  body="A growing guide to local businesses, community facilities and places worth discovering. Verified listings will be added as we gather information from the community."
                />
              }
            />

            {/* Community */}
            <Route path="/community/news" element={<CommunityNewsPage />} />

            <Route
              path="/community/news/:slug"
              element={<CommunityNewsArticlePage />}
            />

            <Route path="/community/events" element={<CommunityEventsPage />} />

            <Route
              path="/community/events/:slug"
              element={<CommunityEventDetailPage />}
            />

            <Route
              path="/community/organisations"
              element={<CommunityOrganisationsPage />}
            />

            <Route
              path="/community/organisations/:slug"
              element={<CommunityOrganisationProfilePage />}
            />

            <Route
              path="/community/safety"
              element={
                <SimplePage
                  eyebrow="Community"
                  title="A safer neighbourhood, together."
                  body="Community safety information, important alerts and neighbourhood updates."
                />
              }
            />

            <Route
              path="/contact"
              element={
                <SimplePage
                  eyebrow="Get involved"
                  title="Your neighbourhood. Your voice."
                  body="Have a suggestion, a community story or an event to share? Our public submission forms will be added in a later development stage."
                />
              }
            />
          </Route>
        </Route>

        {/* Administration */}
        <Route path="/admin/login" element={<AdminLoginPage />} />

        {/* Protected administration area */}
        <Route element={<ProtectedAdminRoute />}>
          <Route element={<AdminLayout />}>
            <Route
              path="/admin"
              element={<Navigate to="/admin/dashboard" replace />}
            />
            <Route
              path="/admin/businesses"
              element={<BusinessesManagementPage />}
            />

            <Route
              path="/admin/businesses/new"
              element={<BusinessFormPage />}
            />
            <Route
              path="/admin/businesses/categories"
              element={<BusinessCategoriesPage />}
            />
            <Route
              path="/admin/businesses/:id/edit"
              element={<BusinessFormPage />}
            />

            <Route
              path="/admin/organisations"
              element={<OrganisationsManagementPage />}
            />

            <Route
              path="/admin/organisations/new"
              element={<OrganisationFormPage />}
            />

            <Route
              path="/admin/organisations/:id/edit"
              element={<OrganisationFormPage />}
            />

            <Route path="/admin/dashboard" element={<AdminDashboardPage />} />

            <Route
              path="/admin/administrators"
              element={<AdministratorsPage />}
            />

            <Route path="/admin/news" element={<NewsManagementPage />} />

            <Route path="/admin/events" element={<EventsManagementPage />} />

            <Route path="/admin/gallery" element={<MediaLibraryPage />} />

            <Route
              path="/admin/homepage-media"
              element={<HomepageMediaManagerPage />}
            />
          </Route>
        </Route>
      </Routes>
    </div>
  );
}
