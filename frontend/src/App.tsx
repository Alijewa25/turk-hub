import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { AuthView } from './components/AuthView';
import { CountrySelection } from './components/CountrySelection';
import { Sidebar } from './components/layout/Sidebar';
import { RightPanel } from './components/layout/RightPanel';
import { TopHeader } from './components/layout/TopHeader';
import { MobileMenu } from './components/layout/MobileMenu';
import { StoriesBar } from './components/StoriesBar';
import { StoryViewer } from './components/StoryViewer';
import { PostCard, PostData } from './components/PostCard';
import { UserAvatar } from './components/UserAvatar';
import { CreatePostModal } from './components/CreatePostModal';
import { Dictionary } from './components/Dictionary';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExploreView } from './components/ExploreView';
import { ProfileView } from './components/ProfileView';
import { ProjectHub } from './components/ProjectHub';
import { RoomsView } from './components/RoomsView';
import { MessagesView } from './components/MessagesView';
import { NewsView } from './components/NewsView';
import { AdminDashboardView } from './components/AdminDashboardView';
import {
  ApiPost,
  API_URL,
  AUTH_EXPIRED_EVENT,
  createNotificationWebSocket,
  createProject,
  deleteStory,
  DirectMessage,
  fetchCurrentUser,
  fetchAdminStats,
  fetchNotifications,
  fetchPosts,
  fetchProjects,
  fetchStories,
  fetchSuggestions,
  followUser,
  FollowUser,
  joinProject,
  isStoryActive,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  NotificationItem,
  ProjectDraft,
  ProjectItem,
  publishStory,
  StoryItem,
  storyTimestampMs,
  timeAgo,
  unfollowUser,
} from './api';
import { formatNotificationText, translateStatic, useI18n } from './i18n';
import { Bell, MessageCircle, Sparkles, UserPlus } from 'lucide-react';

const VALID_TABS = new Set([
  'home',
  'explore',
  'rooms',
  'messages',
  'projects',
  'dictionary',
  'notifications',
  'news',
  'admin',
  'profile',
]);

function restoreActiveTab(): string {
  const hash = window.location.hash.replace(/^#/, '');
  const stored = sessionStorage.getItem('th_active_tab');
  const candidate = hash || stored || 'home';
  return VALID_TABS.has(candidate) ? candidate : 'home';
}

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function loadNumberSet(key: string): Set<number> {
  const raw = loadStored<unknown>(key, []);
  return new Set<number>(Array.isArray(raw) ? (raw as number[]) : []);
}

function loadSeenStories(): Set<number> {
  return loadNumberSet('th_seen_stories');
}

function mapApiPost(p: ApiPost): PostData {
  const hasMedia = Boolean(p.image_url || p.file_url);
  return {
    id: String(p.id),
    authorId: p.user_id,
    author: p.author?.full_name || translateStatic('userGeneric'),
    avatarUrl: p.author?.profile_picture,
    accountType: p.author?.account_type,
    orgName: p.author?.org_name,
    isVerified: p.author?.is_verified,
    isAdmin: p.author?.is_admin,
    country: p.author?.country || '',
    role: p.author?.university || '',
    time: timeAgo(p.created_at) || '',
    createdAt: p.created_at,
    body: p.body || '',
    media: hasMedia
      ? {
          title: p.file_name || undefined,
          image: p.image_url || undefined,
          fileUrl: p.file_url || undefined,
          fileName: p.file_name || undefined,
        }
      : undefined,
    likes: p.likes_count || 0,
    comments: p.comments_count || 0,
    is_liked: p.is_liked ?? p.liked_by_me ?? false,
    liked_by_me: p.liked_by_me ?? p.is_liked ?? false,
    is_saved: p.is_saved ?? false,
    sourceLang: p.source_lang || undefined,
  };
}

export function App() {
  const { t, lang } = useI18n();
  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  const [authResolved, setAuthResolved] = useState(() => !localStorage.getItem('token'));
  const [user, setUser] = useState<any>(() => loadStored<any>('user', null));
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [activeTab, setActiveTab] = useState(restoreActiveTab);
  const [profileViewUserId, setProfileViewUserId] = useState<number | null>(() => {
    const stored = sessionStorage.getItem('th_profile_user_id');
    return stored ? Number(stored) : null;
  });
  const [projectViewId, setProjectViewId] = useState<number | null>(null);
  const [messagesTarget, setMessagesTarget] = useState<any>(null);
  const [userPosts, setUserPosts] = useState<PostData[]>(() => loadStored<PostData[]>('th_user_posts', []));
  const [feedPosts, setFeedPosts] = useState<PostData[]>([]);
  const [feedLoading, setFeedLoading] = useState(true);
  const [feedError, setFeedError] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [createMode, setCreateMode] = useState<'post' | 'story'>('post');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pendingNewsCount, setPendingNewsCount] = useState(0);

  const [stories, setStories] = useState<StoryItem[]>([]);
  const [storiesLoaded, setStoriesLoaded] = useState(false);
  const [storyDeleteError, setStoryDeleteError] = useState(false);
  const [viewerUserId, setViewerUserId] = useState<number | null>(null);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [seenIds, setSeenIds] = useState<Set<number>>(loadSeenStories);

  const [suggestions, setSuggestions] = useState<FollowUser[]>([]);
  const [followingIds, setFollowingIds] = useState<Set<number>>(new Set());
  const [followPendingIds, setFollowPendingIds] = useState<Set<number>>(new Set());

  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [projectsError, setProjectsError] = useState('');
  const [joinedProjectIds, setJoinedProjectIds] = useState<Set<number>>(() =>
    loadNumberSet('th_joined_projects')
  );
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const notificationsFetchInFlight = useRef(false);

  const activeStories = stories.filter(isStoryActive);
  const viewingStories = activeStories
    .filter((story) => story.user.id === viewerUserId)
    .sort((a, b) => (storyTimestampMs(a.created_at) ?? 0) - (storyTimestampMs(b.created_at) ?? 0));
  const [incomingDirectMessage, setIncomingDirectMessage] = useState<DirectMessage | null>(null);
  const [highlightedPostId, setHighlightedPostId] = useState<number | null>(null);

  const handleLogout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('th_user_posts');
    localStorage.removeItem('th_joined_projects');
    setToken(null);
    setUser(null);
    setUserPosts([]);
    setFeedPosts([]);
    setJoinedProjectIds(new Set());
    setNotifications([]);
    setUnreadCount(0);
    setIncomingDirectMessage(null);
    setNeedsOnboarding(false);
    setActiveTab('home');
    setProfileViewUserId(null);
    setMessagesTarget(null);
    setMobileMenuOpen(false);
  }, []);

  useEffect(() => {
    window.addEventListener(AUTH_EXPIRED_EVENT, handleLogout);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, handleLogout);
  }, [handleLogout]);

  const loadNotifications = useCallback(async () => {
    if (!token || notificationsFetchInFlight.current) return;
    notificationsFetchInFlight.current = true;
    try {
      const res = await fetchNotifications(token);
      setNotifications(res.notifications);
      setUnreadCount(res.unread_count);
    } finally {
      notificationsFetchInFlight.current = false;
    }
  }, [token]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (!token || !user?.id) return;
    const cleanupWs = createNotificationWebSocket(
      token,
      user.id,
      (newNotif) => {
        setNotifications((prev) => {
          const filtered = prev.filter((n) => n.id !== newNotif.id);
          return [newNotif, ...filtered];
        });
        setUnreadCount((c) => c + 1);
      },
      undefined,
      setIncomingDirectMessage
    );
    const pollInterval = setInterval(() => {
      void loadNotifications();
    }, 15000);

    return () => {
      cleanupWs();
      clearInterval(pollInterval);
    };
  }, [token, user?.id, loadNotifications]);

  useEffect(() => {
    localStorage.setItem('th_user_posts', JSON.stringify(userPosts));
  }, [userPosts]);

  useEffect(() => {
    localStorage.setItem('th_joined_projects', JSON.stringify([...joinedProjectIds]));
  }, [joinedProjectIds]);

  const refreshFeed = useCallback(async (authToken: string) => {
    setFeedLoading(true);
    setFeedError(false);
    try {
      const apiPosts = await fetchPosts(authToken);
      setFeedPosts(apiPosts.map(mapApiPost));
    } catch {
      setFeedError(true);
    } finally {
      setFeedLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!token) {
      setAuthResolved(true);
      return;
    }

    let active = true;
    fetchCurrentUser(token)
      .then((freshUser) => {
        if (!active) return;
        setUser(freshUser);
        localStorage.setItem('user', JSON.stringify(freshUser));
        if (!freshUser.country) setNeedsOnboarding(true);
        if (freshUser.is_admin) {
          fetchAdminStats(token).then((stats) => setPendingNewsCount(stats.pending_news)).catch(() => setPendingNewsCount(0));
        }
      })
      .catch((err) => {
        if (!active) return;
        if (err?.response?.status === 401) {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          setToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setAuthResolved(true);
      });

    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    if (!token) return;
    void refreshFeed(token);

    fetchStories(token)
      .then((data) => {
        setStories(data.filter(isStoryActive));
        setStoriesLoaded(true);
      })
      .catch(() => setStoriesLoaded(true));

    fetchSuggestions(token)
      .then((data) => {
        setSuggestions(data);
        setFollowingIds(new Set(data.filter((u) => u.is_following).map((u) => u.id)));
      })
      .catch(() => undefined);
  }, [token, refreshFeed]);

  useEffect(() => {
    const expirationTimer = window.setInterval(() => {
      setStories((current) => current.filter(isStoryActive));
    }, 60_000);
    return () => window.clearInterval(expirationTimer);
  }, []);

  useEffect(() => {
    if (viewerUserId === null) return;
    if (viewingStories.length === 0) {
      setViewerUserId(null);
      setViewerIndex(0);
    } else if (viewerIndex >= viewingStories.length) {
      setViewerIndex(viewingStories.length - 1);
    }
  }, [viewerUserId, viewerIndex, viewingStories.length]);

  const loadProjects = useCallback(async () => {
    if (!token) return;
    setProjectsLoading(true);
    setProjectsError('');
    try {
      setProjects(await fetchProjects(token));
    } catch {
      setProjectsError(translateStatic('projectsLoadFailed'));
    } finally {
      setProjectsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) void loadProjects();
  }, [token, loadProjects]);

  useEffect(() => {
    sessionStorage.setItem('th_active_tab', activeTab);
    window.history.replaceState(null, '', `#${activeTab}`);
    if (profileViewUserId) sessionStorage.setItem('th_profile_user_id', String(profileViewUserId));
    else sessionStorage.removeItem('th_profile_user_id');
  }, [activeTab, profileViewUserId]);

  const ownPosts = useMemo(() => [
    ...userPosts,
    ...feedPosts.filter((p) => p.authorId === user?.id && !userPosts.some((u) => u.id === p.id)),
  ], [userPosts, feedPosts, user?.id]);

  if (!authResolved) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-black text-sm text-slate-400" role="status">
        {t('loading')}
      </main>
    );
  }

  if (!token) {
    return (
      <AuthView
        onLoginSuccess={(tok, u, isNewUser) => {
          setToken(tok);
          setUser(u);
          setNeedsOnboarding(Boolean(isNewUser) || !u?.country);
          setActiveTab('home');
        }}
      />
    );
  }

  if (needsOnboarding) {
    return (
      <CountrySelection
        onContinue={(updatedUser) => {
          setUser(updatedUser);
          localStorage.setItem('user', JSON.stringify(updatedUser));
          setNeedsOnboarding(false);
          setActiveTab('home');
        }}
      />
    );
  }

  const handleTabChange = (tab: string) => {
    if (tab === 'profile') {
      setProfileViewUserId(null);
    }
    if (tab !== 'projects') {
      setProjectViewId(null);
    }
    setActiveTab(tab);
    sessionStorage.setItem('th_active_tab', tab);
    window.history.replaceState(null, '', `#${tab}`);
    setMobileMenuOpen(false);
  };

  const pageTitle: Record<string, string> = {
    home: t('navHome'),
    explore: t('navExplore'),
    rooms: t('navRooms'),
    messages: t('navMessages'),
    news: t('navNews'),
    admin: t('navAdmin'),
    dictionary: t('navDictionary'),
    projects: t('navProjects'),
    notifications: t('navNotifications'),
    profile: t('navProfile'),
  };

  const openCreate = (mode: 'post' | 'story') => {
    setCreateMode(mode);
    setShowCreate(true);
    setMobileMenuOpen(false);
  };

  const handlePublish = async (body: string, media?: any) => {
    if (createMode === 'story') {
      const story = await publishStory(
        token,
        body,
        user?.country,
        media?.image_url || media?.file_url || null
      );
      setStories((prev) => [story, ...prev.filter((item) => item.id !== story.id && isStoryActive(item))]);
      setShowCreate(false);
      return;
    }

    const res = await fetch(`${API_URL}/api/posts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        body,
        image_url: media?.image_url || undefined,
        file_url: media?.file_url || undefined,
        file_name: media?.file_name || undefined,
      }),
    });

    if (!res.ok) {
      const detail = await res.json().catch(() => null);
      throw new Error(detail?.detail || translateStatic('postCreateFailed'));
    }

    const created: ApiPost = await res.json();
    const mapped = mapApiPost(created);
    setUserPosts((prev) => [mapped, ...prev.filter((p) => p.id !== mapped.id)]);
    setFeedPosts((prev) => [mapped, ...prev.filter((p) => p.id !== mapped.id)]);
    setShowCreate(false);
    setActiveTab('home');
  };

  const markStorySeen = (story: StoryItem) => {
    const next = new Set(seenIds);
    next.add(story.id);
    setSeenIds(next);
    localStorage.setItem('th_seen_stories', JSON.stringify([...next]));
  };

  const selectStories = (group: StoryItem[]) => {
    const activeGroup = group
      .filter(isStoryActive)
      .sort((a, b) => (storyTimestampMs(a.created_at) ?? 0) - (storyTimestampMs(b.created_at) ?? 0));
    if (!activeGroup.length) return;
    setViewerUserId(activeGroup[0].user.id);
    setViewerIndex(0);
    markStorySeen(activeGroup[0]);
  };

  const navStory = (index: number) => {
    const story = viewingStories[index];
    if (!story) return;
    setViewerIndex(index);
    markStorySeen(story);
  };

  const handleDeleteStory = async (story: StoryItem) => {
    setStoryDeleteError(false);
    setStories((current) => current.filter((item) => item.id !== story.id));
    try {
      await deleteStory(token, story.id);
    } catch (error) {
      setStoryDeleteError(true);
      if (isStoryActive(story)) {
        setStories((current) => current.some((item) => item.id === story.id)
          ? current
          : [...current, story].sort(
            (a, b) => (storyTimestampMs(b.created_at) ?? 0) - (storyTimestampMs(a.created_at) ?? 0),
          ));
      }
      throw error;
    }
  };

  const toggleFollow = async (id: number) => {
    if (!token || followPendingIds.has(id)) return;
    setFollowPendingIds((prev) => new Set(prev).add(id));
    const wasFollowing = followingIds.has(id);
    try {
      const result = wasFollowing
        ? await unfollowUser(token, id)
        : await followUser(token, id);
      setFollowingIds((prev) => {
        const next = new Set(prev);
        if (result.following) next.add(id);
        else next.delete(id);
        return next;
      });
      setSuggestions((prev) => prev.map((suggestion) => suggestion.id === id
        ? { ...suggestion, is_following: result.following, followers_count: result.followers }
        : suggestion));
    } catch {
      // Keep the current follow state when the request fails.
    } finally {
      setFollowPendingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  const toggleProjectJoin = async (id: number) => {
    setJoinedProjectIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    if (token) {
      try {
        await joinProject(token, id);
      } catch (err) {
        console.warn('Could not join project on backend', err);
      }
    }
  };

  const handleNotificationClick = async (notif: NotificationItem) => {
    if (!notif.is_read) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      void markNotificationAsRead(token, notif.id);
    }

    if (notif.type === 'like' || notif.type === 'comment') {
      setActiveTab('home');
      if (notif.post_id || notif.entity_id) {
        const postId = Number(notif.post_id || notif.entity_id);
        setHighlightedPostId(postId);
        window.setTimeout(() => document.getElementById(`post-${postId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100);
        window.setTimeout(() => setHighlightedPostId(null), 3000);
      }
    } else if (notif.type === 'follow') {
      if (notif.actor_id) {
        setProfileViewUserId(notif.actor_id);
      }
      setActiveTab('profile');
    } else if (notif.type === 'project_join' || notif.type === 'project_accept') {
      setActiveTab('projects');
    } else if (notif.type === 'message') {
      if (notif.actor_id) {
        setMessagesTarget({
          id: notif.actor_id,
          full_name: notif.actor?.full_name || translateStatic('userGeneric'),
        });
      }
      setActiveTab('messages');
    } else {
      setActiveTab('home');
    }
  };

  const handleMarkAllNotificationsAsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
    await markAllNotificationsAsRead(token);
  };

  const handleCreateProject = async (draft: ProjectDraft) => {
    const project = await createProject(token, draft);
    setProjects((prev) => [project, ...prev.filter((p) => p.id !== project.id)]);
    setProjectsError('');
  };

  const serverIds = new Set(feedPosts.map((p) => p.id));
  const localOnly = userPosts.filter((p) => !serverIds.has(p.id));
  const displayFeed = [...localOnly, ...feedPosts];
  const handleSavedChange = (postId: string | number, isSaved: boolean) => {
    const update = (post: PostData) => (String(post.id) === String(postId) ? { ...post, is_saved: isSaved } : post);
    setFeedPosts((prev) => prev.map(update));
    setUserPosts((prev) => prev.map(update));
  };

  return (
    <div className="min-h-screen bg-black text-slate-100 md:flex">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={handleTabChange}
        user={user}
        onCreatePost={() => openCreate('post')}
        onLogout={handleLogout}
        token={token}
        unreadCount={unreadCount}
        pendingNewsCount={pendingNewsCount}
        onViewProfile={(id) => {
          setProfileViewUserId(id);
          setActiveTab('profile');
        }}
      />

      <TopHeader
        user={user}
        setActiveTab={handleTabChange}
        onCreatePost={() => openCreate('post')}
        onOpenMenu={() => setMobileMenuOpen(true)}
        unreadCount={unreadCount}
        notifications={notifications}
        onNotificationClick={handleNotificationClick}
        onMarkAllAsRead={handleMarkAllNotificationsAsRead}
      />

      <MobileMenu
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        activeTab={activeTab}
        setActiveTab={handleTabChange}
        user={user}
        onCreatePost={() => openCreate('post')}
        onLogout={handleLogout}
        unreadCount={unreadCount}
        pendingNewsCount={pendingNewsCount}
      />

      <div className="min-w-0 flex-1 lg:pr-80">
        <main className="mx-auto w-full max-w-[620px] px-3 md:px-4 pt-4 pb-28 md:py-6">
          <h1 className="sr-only">{pageTitle[activeTab] || 'TURK HUB'}</h1>
          {activeTab === 'home' && (
            <>
              <StoriesBar
                stories={activeStories}
                ownUserId={user?.id}
                ownAvatar={user?.avatar_url ?? user?.profile_picture}
                ownName={user?.full_name}
                seenIds={seenIds}
                onSelectStories={selectStories}
                onAddStory={() => openCreate('story')}
              />
              {storyDeleteError && (
                <p className="mb-3 text-center text-xs text-red-400" role="alert">{t('storyDeleteFailed')}</p>
              )}
              {!storiesLoaded && (
                <div className="mb-4 text-[11px] text-neutral-500 animate-pulse">{t('loading')}</div>
              )}
              {feedLoading && displayFeed.length === 0 && (
                <div className="mb-4 text-[11px] text-neutral-500" role="status">{t('loading')}</div>
              )}
              {feedError && (
                <p className="mb-4 text-xs text-red-400" role="alert">
                  {t('sectionLoadError').replace('{section}', t('navHome'))}
                </p>
              )}
              {!feedLoading && !feedError && displayFeed.length === 0 && (
                <p className="mb-4 rounded-xl border border-dashed border-neutral-800 p-6 text-center text-xs text-slate-500">
                  {t('feedEmpty')}
                </p>
              )}
              {displayFeed.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  token={token}
                  postId={post.id}
                  highlighted={highlightedPostId === Number(post.id)}
                  onSavedChange={handleSavedChange}
                  onDeleted={(deletedId) => {
                    setFeedPosts((prev) => prev.filter((item) => String(item.id) !== String(deletedId)));
                    setUserPosts((prev) => prev.filter((item) => String(item.id) !== String(deletedId)));
                  }}
                  user={user}
                  onViewProfile={(id) => {
                    setProfileViewUserId(id);
                    setActiveTab('profile');
                  }}
                />
              ))}
            </>
          )}

          {activeTab === 'explore' && (
            <ErrorBoundary title={t('sectionLoadError').replace('{section}', t('navExplore'))}>
              <ExploreView
                token={token}
                onNavigate={(tab, payload) => {
                  if (tab === 'profile' && payload?.viewUserId) {
                    setProfileViewUserId(payload.viewUserId);
                  }
                  if (tab === 'messages' && payload?.messageUser) {
                    setMessagesTarget(payload.messageUser);
                  }
                  setActiveTab(tab);
                }}
                onViewProfile={(id) => {
                  setProfileViewUserId(id);
                  setActiveTab('profile');
                }}
                onOpenMessages={(target) => {
                  setMessagesTarget(target);
                  setActiveTab('messages');
                }}
              />
            </ErrorBoundary>
          )}

          {activeTab === 'rooms' && (
            <ErrorBoundary title={t('sectionLoadError').replace('{section}', t('navRooms'))}>
              <RoomsView />
            </ErrorBoundary>
          )}

          {activeTab === 'messages' && (
            <ErrorBoundary title={t('sectionLoadError').replace('{section}', t('navMessages'))}>
              <MessagesView
                token={token}
                currentUser={user}
                initialTarget={messagesTarget}
                incomingMessage={incomingDirectMessage}
                onClose={() => setMessagesTarget(null)}
              />
            </ErrorBoundary>
          )}

          {activeTab === 'news' && (
            <ErrorBoundary title={t('sectionLoadError').replace('{section}', t('navNews'))}>
              <NewsView token={token} user={user} />
            </ErrorBoundary>
          )}

          {activeTab === 'admin' && (
            <ErrorBoundary title={t('adminPanel')}>
              <AdminDashboardView
                token={token}
                user={user}
                onPendingCountChange={setPendingNewsCount}
              />
            </ErrorBoundary>
          )}

          {activeTab === 'dictionary' && (
            <ErrorBoundary title={t('sectionLoadError').replace('{section}', t('navDictionary'))}>
              <Dictionary />
            </ErrorBoundary>
          )}

          {activeTab === 'projects' && (
            <ErrorBoundary title={t('sectionLoadError').replace('{section}', t('navProjects'))}>
              <ProjectHub
                projects={projects}
                joinedIds={joinedProjectIds}
                selectedProjectId={projectViewId}
                onSelectedProjectChange={setProjectViewId}
                loading={projectsLoading}
                error={projectsError}
                onRetry={() => void loadProjects()}
                onJoin={toggleProjectJoin}
                onCreate={handleCreateProject}
                user={user}
                onContactFounder={(ownerId) => {
                  setMessagesTarget({ id: ownerId });
                  setActiveTab('messages');
                }}
              />
            </ErrorBoundary>
          )}

          {activeTab === 'notifications' && (
            <ErrorBoundary title={t('sectionLoadError').replace('{section}', t('navNotifications'))}>
              <section>
                <div className="flex items-center gap-2 mb-4">
                  <Bell className="w-5 h-5 text-skyBlue" />
                  <h2 className="text-base font-bold text-slate-100">{t('navNotifications')}</h2>
                </div>
                <ul className="space-y-2">
                  {notifications.map((n) => {
                    const Icon = n.type === 'follow' ? UserPlus : n.type === 'message' ? MessageCircle : Bell;
                    return (
                      <li
                        key={n.id}
                        onClick={() => void handleNotificationClick(n)}
                        className={`flex items-center gap-3 rounded-xl border border-neutral-800 bg-neutral-900/60 px-3 py-3 hover:border-neutral-700 transition-colors cursor-pointer ${!n.is_read ? 'border-skyBlue/40 bg-skyBlue/5' : ''}`}
                      >
                        <span className="w-9 h-9 rounded-full bg-neutral-900 flex items-center justify-center text-skyBlue">
                          <Icon className="w-4 h-4" />
                        </span>
                        <UserAvatar name={n.actor_name} avatarUrl={n.actor_avatar} className="w-8 h-8" />
                        <span className="min-w-0 flex-1 text-xs text-slate-300">{formatNotificationText(n, lang, t)}</span>
                        <span className="text-[10px] text-slate-600 shrink-0">{timeAgo(n.created_at, lang.toLowerCase())}</span>
                      </li>
                    );
                  })}
                  {!notifications.length && <li className="text-xs text-slate-500">{t('noNotifications')}</li>}
                </ul>
              </section>
            </ErrorBoundary>
          )}

          {activeTab === 'profile' && (
            <ErrorBoundary title={t('sectionLoadError').replace('{section}', t('navProfile'))}>
              <ProfileView
                user={user}
                posts={ownPosts}
                projects={projects}
                onLogout={handleLogout}
                onNavigate={(tab, payload) => {
                  if (typeof payload?.projectId === 'number') {
                    setProjectViewId(payload.projectId);
                  }
                  if (payload?.viewUserId || payload?.id) {
                    setProfileViewUserId(payload.viewUserId || payload.id);
                  }
                  if (payload?.messageUser) {
                    setMessagesTarget(payload.messageUser);
                    setActiveTab('messages');
                    return;
                  }
                  setActiveTab(tab);
                }}
                viewUserId={profileViewUserId}
                onClearView={() => setProfileViewUserId(null)}
                onOpenMessages={(target) => {
                  setMessagesTarget(target);
                  setActiveTab('messages');
                }}
                onUserUpdated={(updatedUser) => {
                  setUser(updatedUser);
                  localStorage.setItem('user', JSON.stringify(updatedUser));
                }}
                token={token}
              />
            </ErrorBoundary>
          )}

          {activeTab === 'home' && (
            <div className="flex items-center justify-center gap-2 py-6 text-[11px] text-neutral-600">
              <Sparkles className="w-3.5 h-3.5 text-skyBlue/60" />
              {t('feedFooter')}
            </div>
          )}
        </main>
      </div>

      <RightPanel
        user={user}
        suggestions={suggestions}
        followingIds={followingIds}
        followPendingIds={followPendingIds}
        onToggleFollow={toggleFollow}
        projects={projects}
        joinedProjectIds={joinedProjectIds}
        onJoinProject={toggleProjectJoin}
        setActiveTab={handleTabChange}
      />

      <BottomNav activeTab={activeTab} setActiveTab={handleTabChange} user={user} pendingNewsCount={pendingNewsCount} />

      <CreatePostModal
        open={showCreate}
        mode={createMode}
        onClose={() => setShowCreate(false)}
        onPublish={handlePublish}
      />

      {viewerUserId !== null && viewingStories.length > 0 && (
        <StoryViewer
          stories={viewingStories}
          index={viewerIndex}
          ownUserId={user?.id}
          onClose={() => setViewerUserId(null)}
          onNav={navStory}
          onDelete={handleDeleteStory}
          onAddStory={() => {
            setViewerUserId(null);
            openCreate('story');
          }}
        />
      )}
    </div>
  );
}
