import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2, X } from 'lucide-react';
import { mediaUrl, StoryItem } from '../api';
import { localizedCountryName, useI18n } from '../i18n';
import { UserAvatar } from './UserAvatar';

interface StoryViewerProps {
  stories: StoryItem[];
  index: number;
  ownUserId?: number;
  onClose: () => void;
  onNav: (index: number) => void;
  onDelete: (story: StoryItem) => Promise<void>;
  onAddStory: () => void;
}

const PROGRESS_MS = 5000;

export const StoryViewer: React.FC<StoryViewerProps> = ({
  stories,
  index,
  ownUserId,
  onClose,
  onNav,
  onDelete,
  onAddStory,
}) => {
  const { lang, t } = useI18n();
  const story = stories[index];
  const [progress, setProgress] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isOwnStory = story?.user.id === ownUserId;

  const next = useCallback(() => {
    if (index + 1 < stories.length) {
      onNav(index + 1);
    } else {
      onClose();
    }
  }, [index, stories.length, onNav, onClose]);

  const prev = () => {
    if (index > 0) onNav(index - 1);
  };

  const handleDelete = async () => {
    if (!story || deleting || !window.confirm(t('deleteStoryConfirm'))) return;
    setDeleting(true);
    setDeleteError(false);
    try {
      await onDelete(story);
    } catch {
      setDeleteError(true);
    } finally {
      setDeleting(false);
    }
  };

  useEffect(() => {
    setProgress(0);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setProgress((p) => {
        if (p + 100 / (PROGRESS_MS / 100) >= 100) {
          clearInterval(timerRef.current!);
          next();
          return 100;
        }
        return p + 100 / (PROGRESS_MS / 100);
      });
    }, 100);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [index, next]);

  if (!story) return null;

  return (
    <div className="fixed inset-0 z-[80] bg-black flex items-center justify-center" onClick={onClose}>
      <div
        className="relative w-full max-w-md h-[80vh] max-h-[640px] bg-gradient-to-b from-neutral-900 via-black to-neutral-900 rounded-none sm:rounded-2xl border border-neutral-900 overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 flex flex-col gap-2">
          <div className="flex gap-1">
            {stories.map((s, i) => (
              <span
                key={s.id}
                className="h-0.5 flex-1 rounded-full overflow-hidden bg-neutral-800"
              >
                <span
                  className="block h-full bg-skyBlue transition-all duration-100"
                  style={{ width: i < index ? '100%' : i === index ? `${progress}%` : '0%' }}
                />
              </span>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <UserAvatar
              name={story.user.full_name}
              avatarUrl={story.user.avatar_url ?? story.user.profile_picture}
              size="xs"
              className="border border-skyBlue/40 text-sm"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-100 truncate">{story.user.full_name}</p>
              <p className="text-[10px] text-slate-500">{localizedCountryName(story.user.country, lang) || t('unknownCountry')} • {t('storyOf')}</p>
            </div>
            <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors" aria-label={t('close')}>
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center px-8 text-center overflow-y-auto gap-4">
          {story.media_url && (
            <img
              src={mediaUrl(story.media_url)}
              alt=""
              className="max-h-[45vh] w-full object-contain rounded-xl border border-neutral-800"
            />
          )}
          <p className="text-xl font-semibold text-slate-100 leading-relaxed">{story.text || (story.media_url ? '' : '...')}</p>
        </div>

        <div className="p-4 flex items-center justify-between">
          <button
            onClick={(e) => {
              e.stopPropagation();
              prev();
            }}
            disabled={index === 0}
            className="p-2 rounded-full bg-neutral-900 border border-neutral-800 text-slate-300 hover:text-skyBlue disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            aria-label={t('previous')}
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <span className="text-[11px] text-neutral-500">
            {index + 1} / {stories.length}
          </span>
          <button
            onClick={(e) => {
              e.stopPropagation();
              next();
            }}
            className="p-2 rounded-full bg-neutral-900 border border-neutral-800 text-slate-300 hover:text-skyBlue transition-colors"
            aria-label={t('next')}
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
        {isOwnStory && (
          <div className="flex flex-col gap-2 px-4 pb-4">
            {deleteError && <p className="text-center text-xs text-red-400" role="alert">{t('storyDeleteFailed')}</p>}
            <div className="flex justify-center gap-3">
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="flex items-center gap-2 rounded-lg border border-red-500/40 px-3 py-2 text-xs text-red-300 hover:bg-red-500/10 disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
                {t('deleteStory')}
              </button>
              <button
                type="button"
                onClick={onAddStory}
                className="flex items-center gap-2 rounded-lg border border-skyBlue/40 px-3 py-2 text-xs text-skyBlue hover:bg-skyBlue/10"
              >
                <Plus className="h-4 w-4" />
                {t('addStory')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};