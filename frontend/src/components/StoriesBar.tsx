import React from 'react';
import { Plus } from 'lucide-react';
import { useI18n } from '../i18n';
import { StoryItem } from '../api';
import { UserAvatar } from './UserAvatar';

interface StoriesBarProps {
  stories: StoryItem[];
  ownAvatar?: string | null;
  ownName?: string | null;
  seenIds: Set<number>;
  onSelectStory: (story: StoryItem) => void;
  onAddStory: () => void;
}

interface RingStory {
  name: string;
  avatarName?: string | null;
  avatarUrl?: string | null;
  story?: StoryItem;
  isOwn: boolean;
  seen: boolean;
}

export const StoriesBar: React.FC<StoriesBarProps> = ({ stories, ownAvatar, ownName, seenIds, onSelectStory, onAddStory }) => {
  const { t } = useI18n();

  const ringStories: RingStory[] = [
    { avatarUrl: ownAvatar, avatarName: ownName, name: t('myStory'), isOwn: true, seen: false },
    ...stories.map((s) => ({
      avatarUrl: s.user.avatar_url ?? s.user.profile_picture,
      avatarName: s.user.full_name,
      name: s.user.full_name,
      story: s,
      isOwn: false,
      seen: seenIds.has(s.id),
    })),
  ].slice(0, 12);

  return (
    <div className="flex gap-4 overflow-x-auto no-scrollbar py-3 px-1 border-b border-neutral-800 mb-4">
      {ringStories.map((s) => (
        <button
          key={s.isOwn ? 'own' : s.story?.id}
          onClick={() => (s.isOwn ? onAddStory() : s.story && onSelectStory(s.story))}
          className="flex flex-col items-center space-y-1 min-w-[64px] cursor-pointer group flex-shrink-0"
        >
          <span
            className={`p-[2px] rounded-full transition-transform duration-200 group-hover:scale-105 ${
              s.seen
                ? 'bg-neutral-900 ring-1 ring-neutral-800'
                : 'bg-gradient-to-tr from-skyBlue via-cyan-400 to-emerald-400 ring-2 ring-skyBlue/40 shadow-lg shadow-skyBlue/20'
            }`}
          >
            <span className="relative">
              <UserAvatar
                name={s.avatarName || s.name}
                avatarUrl={s.avatarUrl}
                size="story"
                className="border-2 border-black text-lg"
              />
              {s.isOwn && (
                <span className="absolute bottom-0 right-0 flex h-5 w-5 items-center justify-center rounded-full border-2 border-black bg-skyBlue text-black">
                  <Plus className="h-3 w-3" strokeWidth={3} />
                </span>
              )}
            </span>
          </span>
          <span className="text-[10px] text-slate-400 truncate w-16 text-center group-hover:text-slate-200 transition-colors">
            {s.name}
          </span>
        </button>
      ))}
    </div>
  );
};