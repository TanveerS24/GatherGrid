import React from 'react';
import { BrowserRouter, Routes, Route, Link, useNavigate } from 'react-router-dom';
import { ToastProvider, AppShell, TopNav, BottomTabs, Button, Avatar } from '@gathergrid/ui';
import { Compass, Map, Globe, Calendar, User as UserIcon } from 'lucide-react';
import { useAuthStore } from '@gathergrid/shared';
import { RequireAuth } from './features/auth/RequireAuth';
import { LoginPage } from './features/auth/LoginPage';
import { RegisterPage } from './features/auth/RegisterPage';
import { ForgotPasswordPage } from './features/auth/ForgotPasswordPage';
import { OnboardingPage } from './features/onboarding/OnboardingPage';
import { ProfilePage } from './features/profile/ProfilePage';
import { DiscoverPage } from './features/discover/DiscoverPage';
import { ActivityDetailPage } from './features/discover/ActivityDetailPage';
import { MapPage } from './features/map/MapPage';
import { OnlinePage } from './features/online/OnlinePage';
import { MyActivitiesPage } from './features/activities/MyActivitiesPage';
import { FormTeamsPage } from './features/teams/FormTeamsPage';
import { OrganizerDetailPage } from './features/organizer/OrganizerDetailPage';
import { GalleryPage } from './pages/gallery/GalleryPage';

const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  const mobileTabs = [
    { id: 'explore', label: 'Explore', icon: <Compass size={20} /> },
    { id: 'map', label: 'Map', icon: <Map size={20} /> },
    { id: 'online', label: 'Online', icon: <Globe size={20} /> },
    { id: 'activities', label: 'My Events', icon: <Calendar size={20} /> },
    { id: 'me', label: 'Profile', icon: <UserIcon size={20} /> },
  ];

  return (
    <AppShell
      topNav={
        <TopNav
          logo={<Link to="/" style={{ color: 'var(--gg-color-primary)', fontWeight: 700 }}>GatherGrid</Link>}
          actions={
            user ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <Link to="/gallery">
                  <Button variant="outline" size="sm">UI Gallery</Button>
                </Link>
                <Link to="/me" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Avatar name={user.name} size="sm" src={user.avatarUrl} />
                  <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--gg-color-ink)' }}>{user.name}</span>
                </Link>
                <Button variant="ghost" size="sm" onClick={() => logout()}>Log out</Button>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <Link to="/login"><Button variant="outline" size="sm">Log In</Button></Link>
                <Link to="/register"><Button variant="primary" size="sm">Sign Up</Button></Link>
              </div>
            )
          }
        >
          {user && (
            <>
              <Link to="/" style={{ color: 'var(--gg-color-ink)', fontWeight: 500 }}>Explore</Link>
              <Link to="/map" style={{ color: 'var(--gg-color-ink)', fontWeight: 500 }}>Map</Link>
              <Link to="/online" style={{ color: 'var(--gg-color-ink)', fontWeight: 500 }}>Online</Link>
              <Link to="/activities" style={{ color: 'var(--gg-color-ink)', fontWeight: 500 }}>My Activities</Link>
            </>
          )}
        </TopNav>
      }
      bottomTabs={
        user ? (
          <BottomTabs
            tabs={mobileTabs}
            activeTab="explore"
            onChange={(tab) => {
              if (tab === 'explore') navigate('/');
              else if (tab === 'me') navigate('/me');
              else navigate(`/${tab}`);
            }}
          />
        ) : null
      }
    >
      {children}
    </AppShell>
  );
};

export const App: React.FC = () => {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <ToastProvider>
        <AppLayout>
          <Routes>
            {/* Public Auth Routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />

            {/* Mandatory Protected Routes (ADR 007) */}
            <Route
              path="/"
              element={
                <RequireAuth>
                  <DiscoverPage />
                </RequireAuth>
              }
            />
            <Route
              path="/map"
              element={
                <RequireAuth>
                  <MapPage />
                </RequireAuth>
              }
            />
            <Route
              path="/online"
              element={
                <RequireAuth>
                  <OnlinePage />
                </RequireAuth>
              }
            />
            <Route
              path="/activities"
              element={
                <RequireAuth>
                  <MyActivitiesPage />
                </RequireAuth>
              }
            />
            <Route
              path="/activites"
              element={
                <RequireAuth>
                  <MyActivitiesPage />
                </RequireAuth>
              }
            />
            <Route
              path="/me/activities"
              element={
                <RequireAuth>
                  <MyActivitiesPage />
                </RequireAuth>
              }
            />
            <Route
              path="/activities/:id"
              element={
                <RequireAuth>
                  <ActivityDetailPage />
                </RequireAuth>
              }
            />
            <Route
              path="/activities/:id/teams"
              element={
                <RequireAuth>
                  <FormTeamsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/activities/:id/form-teams"
              element={
                <RequireAuth>
                  <FormTeamsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/organizers/:id"
              element={
                <RequireAuth>
                  <OrganizerDetailPage />
                </RequireAuth>
              }
            />
            <Route
              path="/onboarding"
              element={
                <RequireAuth>
                  <OnboardingPage />
                </RequireAuth>
              }
            />
            <Route
              path="/me"
              element={
                <RequireAuth>
                  <ProfilePage />
                </RequireAuth>
              }
            />
            <Route
              path="/me/profile"
              element={
                <RequireAuth>
                  <ProfilePage />
                </RequireAuth>
              }
            />
            <Route
              path="/gallery"
              element={
                <RequireAuth>
                  <GalleryPage />
                </RequireAuth>
              }
            />

            {/* Friendly 404 */}
            <Route
              path="*"
              element={
                <RequireAuth>
                  <div style={{ textAlign: 'center', padding: '4rem 1rem' }}>
                    <h2>Page Not Found</h2>
                    <p style={{ margin: '1rem 0', color: 'var(--gg-color-muted)' }}>
                      The page you are looking for does not exist.
                    </p>
                    <Link to="/"><Button variant="primary">Return Home</Button></Link>
                  </div>
                </RequireAuth>
              }
            />
          </Routes>
        </AppLayout>
      </ToastProvider>
    </BrowserRouter>
  );
};
