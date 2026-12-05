import React from 'react';
import { Plus } from 'lucide-react';
import { useI18n } from '../i18n';
import { StoryItem, storyTimestampMs } from '../api';
import { UserAvatar } from './UserAvatar';

interface StoriesBarProps {
  stories: StoryItem[];
  ownUserId?: number;
  ownAvatar?: string | null;
  ownName?: string | null;
  seenIds: Set<number>;
  onSelectStories: (stories: StoryItem[]) => void;
  onAddStory: () => void;
}

interface RingStory {
  name: string;
  avatarName?: string | null;
  avatarUrl?: string | null;
  stories: StoryItem[];
  isOwn: boolean;
  seen: boolean;
}

export const StoriesBar: React.FC<StoriesBarProps> = ({
  stories,
  ownUserId,
  ownAvatar,
  ownName,
  seenIds,
  onSelectStories,
  onAddStory,
}) => {
  const { t } = useI18n();
  const storyGroups = new Map<number, StoryItem[]>();
  const sortedStories = [...stories].sort(
    (a, b) => (storyTimestampMs(b.created_at) ?? 0) - (storyTimestampMs(a.created_at) ?? 0),
  );
  for (const story of sortedStories) {
    const group = storyGroups.get(story.user.id) || [];
    group.push(story);
    storyGroups.set(story.user.id, group);
  }
  const ownStories = storyGroups.get(ownUserId ?? -1) || [];

  const ringStories: RingStory[] = [
    {
      avatarUrl: ownAvatar,
      avatarName: ownName,
      name: t('myStory'),
      stories: ownStories,
      isOwn: true,
      seen: false,
    },
    ...Array.from(storyGroups.values())
      .filter((group) => group[0].user.id !== ownUserId)
      .map((group) => ({
        avatarUrl: group[0].user.avatar_url ?? group[0].user.profile_picture,
        avatarName: group[0].user.full_name,
        name: group[0].user.full_name,
        stories: group,
        isOwn: false,
        seen: group.every((story) => seenIds.has(story.id)),
      })),
  ].slice(0, 12);

  return (
    <div className="flex gap-4 overflow-x-auto no-scrollbar py-3 px-1 border-b border-neutral-800 mb-4">
      {ringStories.map((s) => (
        <button
          key={s.isOwn ? 'own' : s.stories[0]?.user.id}
          onClick={() => {
            if (s.isOwn && s.stories.length === 0) {
              onAddStory();
            } else if (s.stories.length > 0) {
              onSelectStories(s.stories);
            }
          }}
          className="flex flex-col items-center space-y-1 min-w-[64px] cursor-pointer group flex-shrink-0"
        >
          <span
            className={`p-[2px] rounded-full transition-transform duration-200 group-hover:scale-105 ${
              !s.isOwn && s.seen
                ? 'bg-neutral-900 ring-1 ring-neutral-800'
                : s.stories.length === 0
                  ? 'bg-neutral-900 ring-1 ring-neutral-700'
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
              {s.isOwn && s.stories.length === 0 && (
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