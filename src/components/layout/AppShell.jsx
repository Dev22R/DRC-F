import { useEffect } from 'react';
import { NavLink, Outlet, useMatch } from 'react-router-dom';
import { motion } from 'framer-motion';
import { MessageCircleHeart, CircleDashed, Camera, UserRound, Heart } from 'lucide-react';
import { useChatStore } from '../../store/chatStore.js';
import { useAuthStore } from '../../store/authStore.js';
import { getSocket } from '../../services/socket.js';
import { cn, getInitials } from '../../utils/cn.js';

export default function AppShell() {
  const user = useAuthStore((s) => s.user);
  const inOpenChat = Boolean(useMatch('/chats/:conversationId'));
  const {
    setOnline,
    setTyping,
    storyBadge,
    snapBadge,
    bumpStoryBadge,
    bumpSnapBadge,
  } = useChatStore();

  const hideMobileNav = inOpenChat;

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handlePresence = ({ userId, isOnline }) => setOnline(userId, isOnline);
    const handleTypingStart = ({ conversationId, userId }) => {
      if (userId === user?.id) return;
      setTyping(conversationId, true);
    };
    const handleTypingStop = ({ conversationId, userId }) => {
      if (userId === user?.id) return;
      setTyping(conversationId, false);
    };
    const handleStoryNew = () => bumpStoryBadge();
    const handleSnapReceived = () => bumpSnapBadge();

    socket.on('presence:update', handlePresence);
    socket.on('typing:start', handleTypingStart);
    socket.on('typing:stop', handleTypingStop);
    socket.on('story:new', handleStoryNew);
    socket.on('snap:received', handleSnapReceived);

    return () => {
      socket.off('presence:update', handlePresence);
      socket.off('typing:start', handleTypingStart);
      socket.off('typing:stop', handleTypingStop);
      socket.off('story:new', handleStoryNew);
      socket.off('snap:received', handleSnapReceived);
    };
  }, [user?.id, setOnline, setTyping, bumpStoryBadge, bumpSnapBadge]);

  const navItems = [
    { to: '/chats', label: 'Chats', icon: MessageCircleHeart, badge: 0 },
    { to: '/status', label: 'Status', icon: CircleDashed, badge: storyBadge },
    { to: '/snaps', label: 'Snaps', icon: Camera, badge: snapBadge },
    { to: '/profile', label: 'Profile', icon: UserRound, badge: 0 },
  ];

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-[#fff5f8] md:flex-row">
      {/* Desktop Left Navigation Rail */}
      <aside className="hidden w-[80px] shrink-0 flex-col items-center justify-between border-r border-pink-200/60 bg-white/80 py-6 backdrop-blur-xl md:flex">
        <div className="flex flex-col items-center gap-7">
          <div
            title="Love-Space"
            className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-400 to-rose-500 shadow-lg shadow-pink-300/60"
          >
            <Heart className="h-6 w-6 fill-white text-white" />
          </div>

          <nav className="flex flex-col items-center gap-3">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={item.label}
                  className={({ isActive }) =>
                    cn(
                      'relative flex h-12 w-12 items-center justify-center rounded-2xl transition',
                      isActive
                        ? 'bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow-md shadow-pink-300/60'
                        : 'text-[#8e6e80] hover:bg-pink-50 hover:text-pink-600'
                    )
                  }
                >
                  <Icon className="h-5 w-5" />
                  {item.badge > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">
                      {item.badge > 9 ? '9+' : item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <NavLink
          to="/profile"
          title={user?.displayName || user?.username}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-pink-100 text-xs font-bold text-pink-700 ring-2 ring-pink-200 transition hover:ring-pink-400"
        >
          {getInitials(user?.displayName || user?.username)}
        </NavLink>
      </aside>

      {/* Main Content */}
      <main className="relative flex min-h-0 flex-1 overflow-hidden">
        <Outlet />
      </main>

      {/* Mobile Bottom Floating Pill Navigation Bar (hidden inside an open chat) */}
      {!hideMobileNav && (
        <div className="safe-bottom pointer-events-none fixed right-0 bottom-0 left-0 z-30 flex justify-center px-3 pb-3 md:hidden">
          <nav className="pointer-events-auto flex w-full max-w-md items-center justify-around rounded-3xl border border-pink-200/80 bg-white/92 px-2 py-2 shadow-[0_12px_36px_-10px_rgba(219,39,119,0.28)] backdrop-blur-xl">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className="relative flex flex-1 flex-col items-center justify-center py-1"
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <motion.span
                          layoutId="love-space-nav-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-2xl bg-gradient-to-r from-pink-100 via-rose-100 to-pink-100"
                        />
                      )}
                      <div
                        className={cn(
                          'relative z-10 flex flex-col items-center gap-0.5 px-2 py-0.5 transition-colors',
                          isActive ? 'text-pink-600' : 'text-[#9b7a8c]'
                        )}
                      >
                        <div className="relative">
                          <Icon className={cn('h-5 w-5', isActive && 'stroke-[2.4]')} />
                          {item.badge > 0 && (
                            <span className="absolute -top-1.5 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white ring-2 ring-white">
                              {item.badge > 9 ? '9+' : item.badge}
                            </span>
                          )}
                        </div>
                        <span
                          className={cn(
                            'text-[10.5px] font-semibold tracking-tight',
                            isActive ? 'text-pink-700' : 'text-[#8e6e80]'
                          )}
                        >
                          {item.label}
                        </span>
                      </div>
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>
      )}
    </div>
  );
}
