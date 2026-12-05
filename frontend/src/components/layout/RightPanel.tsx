import React, { useEffect } from 'react';
import { ArrowRight, Rocket, Sparkles, TrendingUp, X } from 'lucide-react';
import { fetchNews, FollowUser, NewsItem, ProjectItem, SUPPORT_EMAIL } from '../../api';
import { localizedCountryName, type LangCode, useI18n } from '../../i18n';
import { UserAvatar } from '../UserAvatar';
import { AccountBadge } from '../AccountBadge';

interface RightPanelProps {
  user?: any;
  suggestions: FollowUser[];
  followingIds: Set<number>;
  followPendingIds: Set<number>;
  onToggleFollow: (id: number) => void;
  projects?: ProjectItem[];
  joinedProjectIds?: Set<number>;
  onJoinProject?: (id: number) => void;
  setActiveTab: (tab: string) => void;
}

const FOOTER_LINK_KEYS = ['aboutUs', 'help', 'terms', 'privacy'];
const TRENDING_KEYS = ['trendingDictionary', 'trendingHackathon', 'trendingStartup'];
type FooterLinkKey = (typeof FOOTER_LINK_KEYS)[number];

const INFO_CONTENT: Record<LangCode, Record<FooterLinkKey, string>> = {
  AZ: {
    aboutUs: 'Turk Hub altı türk dövlətinin gənclərini layihə, bilik və mədəniyyət ətrafında birləşdirən Pan-Türk şəbəkəsidir.',
    help: 'Hesab, təhlükəsizlik və icma qaydaları ilə bağlı suallarınız üçün dəstək komandamıza yazın.',
    terms: 'Hörmətli ünsiyyət, həqiqi məlumat və təhlükəsiz əməkdaşlıq əsas qaydalarımızdır. Ayrı-seçkilik, təqib və spam icmada qəbul edilmir.',
    privacy: 'Profil və paylaşım məlumatlarınızı Turk Hub xidmətini işlətmək üçün istifadə edirik. Məlumatlarınızı satmırıq; hesabınızı silmək üçün dəstəyə yazın.',
  },
  TR: {
    aboutUs: 'Turk Hub, altı Türk devletinin gençlerini proje, bilgi ve kültür etrafında buluşturan Pan-Türk bir ağdır.',
    help: 'Hesap, güvenlik ve topluluk kurallarıyla ilgili sorularınız için destek ekibimize yazın.',
    terms: 'Saygılı iletişim, doğru bilgi ve güvenli iş birliği temel kurallarımızdır. Ayrımcılık, taciz ve spam toplulukta kabul edilmez.',
    privacy: 'Profil ve gönderi bilgilerinizi Turk Hub hizmetini işletmek için kullanırız. Verilerinizi satmayız; hesabınızı silmek için desteğe yazın.',
  },
  KK: {
    aboutUs: 'Turk Hub — алты түркі мемлекетінің жастарын жоба, білім және мәдениет айналасында біріктіретін пантүркілік желі.',
    help: 'Тіркелгі, қауіпсіздік және қауымдастық ережелері туралы сұрақтарыңыз болса, қолдау қызметіне жазыңыз.',
    terms: 'Сыйластық, шынайы ақпарат және қауіпсіз ынтымақтастық — негізгі қағидаларымыз. Кемсітуге, қудалауға және спамға жол берілмейді.',
    privacy: 'Профиль және жарияланым деректерін Turk Hub қызметін ұсыну үшін қолданамыз. Деректерді сатпаймыз; есептік жазбаны жою үшін қолдауға жазыңыз.',
  },
  KY: {
    aboutUs: 'Turk Hub — алты түрк мамлекетинин жаштарын долбоор, билим жана маданият айланасында бириктирген пан-түрк тармагы.',
    help: 'Аккаунт, коопсуздук жана коомдук эрежелер боюнча суроолоруңуз болсо, колдоо кызматына жазыңыз.',
    terms: 'Сый-урмат, чыныгы маалымат жана коопсуз кызматташуу — негизги эрежелерибиз. Басмырлоо, куугунтук жана спам кабыл алынбайт.',
    privacy: 'Профиль жана жарыя маалыматтарын Turk Hub кызматын иштетүү үчүн колдонобуз. Маалыматтарды сатпайбыз; аккаунтту өчүрүү үчүн колдоого жазыңыз.',
  },
  UZ: {
    aboutUs: 'Turk Hub — olti turkiy davlat yoshlarini loyiha, bilim va madaniyat atrofida birlashtiruvchi pan-turkiy tarmoq.',
    help: 'Hisob, xavfsizlik va hamjamiyat qoidalari bo‘yicha savollaringiz bo‘lsa, yordam xizmatiga yozing.',
    terms: 'Hurmatli muloqot, haqiqiy ma’lumot va xavfsiz hamkorlik asosiy qoidalarimizdir. Kamsitish, ta’qib va spamga yo‘l qo‘yilmaydi.',
    privacy: 'Profil va post ma’lumotlaridan Turk Hub xizmatini ishlatish uchun foydalanamiz. Ma’lumotlaringizni sotmaymiz; hisobni o‘chirish uchun yordamga yozing.',
  },
  TK: {
    aboutUs: 'Turk Hub — alty türk döwletiniň ýaşlaryny taslama, bilim we medeniýet daşynda birleşdirýän pan-türk torudyr.',
    help: 'Hasap, howpsuzlyk we jemgyýet düzgünleri barada soraglaryňyz bolsa, goldaw toparyna ýazyň.',
    terms: 'Hormat, hakyky maglumat we howpsuz hyzmatdaşlyk esasy düzgünlerimizdir. Ählumumy kemsitme, azar bermek we spam kabul edilmeýär.',
    privacy: 'Profil we paýlaşma maglumatlaryny Turk Hub hyzmatyny işletmek üçin ulanýarys. Maglumatlaryňyzy satmaýarys; hasaby pozmak üçin goldawa ýazyň.',
  },
};

const InfoModal: React.FC<{ linkKey: FooterLinkKey; lang: LangCode; title: string; onClose: () => void; closeLabel: string }> = ({
  linkKey,
  lang,
  title,
  onClose,
  closeLabel,
}) => {
  const content = INFO_CONTENT[lang] || INFO_CONTENT.AZ;
  const { t } = useI18n();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-neutral-800 bg-neutral-900 p-5 shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="info-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
          <h2 id="info-modal-title" className="text-sm font-bold text-slate-100">{title}</h2>
          <button type="button" onClick={onClose} aria-label={closeLabel} className="text-slate-400 hover:text-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-slate-300">{content[linkKey]}</p>
        {linkKey === 'help' && (
          SUPPORT_EMAIL ? (
            <a href={`mailto:${SUPPORT_EMAIL}`} className="mt-3 inline-flex text-sm font-semibold text-skyBlue hover:underline">
              {SUPPORT_EMAIL}
            </a>
          ) : (
            <p className="mt-3 text-sm leading-relaxed text-slate-400">{t('supportContactUnavailable')}</p>
          )
        )}
      </div>
    </div>
  );
};

export const RightPanel: React.FC<RightPanelProps> = ({
  user,
  suggestions,
  followingIds,
  followPendingIds,
  onToggleFollow,
  projects = [],
  joinedProjectIds = new Set<number>(),
  onJoinProject,
  setActiveTab,
}) => {
  const { lang, t } = useI18n();
  const [activeInfo, setActiveInfo] = React.useState<FooterLinkKey | null>(null);
  const [latestNews, setLatestNews] = React.useState<NewsItem[]>([]);
  const newsCategoryKeys: Record<string, string> = {
    General: 'categoryGeneral',
    Forum: 'categoryForum',
    Scholarship: 'categoryScholarship',
    Hackathon: 'categoryHackathon',
    Internship: 'categoryInternship',
    Cultural: 'categoryCultural',
    'Platform Update': 'categoryPlatformUpdate',
  };

  useEffect(() => {
    fetchNews(localStorage.getItem('token')).then((items) => setLatestNews(items.slice(0, 3))).catch(() => setLatestNews([]));
  }, []);

  return (
    <aside className="hidden lg:block fixed inset-y-0 right-0 z-30 w-80 border-l border-neutral-900 bg-black px-5 py-6 overflow-y-auto no-scrollbar">
      <div className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4">
        <div className="flex items-center gap-3">
          <UserAvatar name={user?.full_name} avatarUrl={user?.avatar_url || user?.profile_picture} className="w-12 h-12" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-sm font-semibold text-slate-100">
                {user?.account_type === 'organization' ? (user?.org_name || user?.full_name) : (user?.full_name || t('userGeneric'))}
              </p>
              <AccountBadge accountType={user?.account_type} isVerified={user?.is_verified} isAdmin={user?.is_admin} />
            </div>
            <p className="text-xs text-slate-500 truncate">{user?.email || t('noEmail')}</p>
          </div>
        </div>
        <p className="mt-3 text-xs text-slate-400 leading-relaxed">
          {localizedCountryName(user?.country, lang) || t('unknownCountry')} • {user?.university || t('memberRole')} —{' '}
          <span className="text-skyBlue font-medium">{user?.bio || t('innovatorBio')}</span>
        </p>
        <button
          onClick={() => setActiveTab('profile')}
          className="mt-4 w-full py-2 rounded-lg text-xs font-semibold text-skyBlue bg-skyBlue/10 border border-skyBlue/30 hover:bg-skyBlue/20 transition-colors duration-200"
        >
          {t('viewProfile')}
        </button>
      </div>

      <div className="mt-6 rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4">
        <button type="button" onClick={() => setActiveTab('news')} className="mb-3 flex w-full items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
          {t('latestAnnouncements')}
          <ArrowRight className="h-3.5 w-3.5 text-skyBlue" />
        </button>
        <div className="space-y-2">
          {latestNews.slice(0, 3).map((item) => (
            <button key={item.id} type="button" onClick={() => setActiveTab('news')} className="block w-full border-l-2 border-skyBlue/40 pl-3 text-left">
              <span className="block truncate text-xs font-semibold text-slate-200">{item.title}</span>
              <span className="block text-[10px] text-slate-500">{t(newsCategoryKeys[item.category] || 'categoryGeneral')}</span>
            </button>
          ))}
          {!latestNews.length && <p className="text-[11px] text-slate-500">{t('noAnnouncementsYet')}</p>}
        </div>
      </div>

      <div className="mt-6">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">{t('suggestionsForYou')}</h3>
          <TrendingUp className="w-4 h-4 text-skyBlue" />
        </div>
        <ul className="space-y-2">
          {suggestions.slice(0, 3).map((u) => (
            <li
              key={u.id}
              className="flex items-center gap-3 rounded-xl border border-neutral-800 bg-neutral-900/50 px-3 py-2.5 hover:border-skyBlue/40 transition-colors duration-200"
            >
              <UserAvatar name={u.full_name} avatarUrl={u.avatar_url || u.profile_picture} className="w-8 h-8 text-xs" />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1">
                  <span className="block truncate text-xs font-semibold text-slate-100">
                    {u.account_type === 'organization' ? (u.org_name || u.full_name) : u.full_name}
                  </span>
                  <AccountBadge accountType={u.account_type} isVerified={u.is_verified} isAdmin={u.is_admin} compact />
                </span>
                <span className="block text-[10px] text-slate-500">
                  {localizedCountryName(u.country, lang) || t('unknownCountry')} • {u.followers_count} {t('followersSuffix')}
                </span>
              </span>
              <button
                onClick={() => onToggleFollow(u.id)}
                disabled={followPendingIds.has(u.id)}
                className={`text-[11px] font-bold px-2.5 py-1 rounded-lg transition-colors disabled:opacity-50 ${
                  followingIds.has(u.id)
                    ? 'text-slate-300 border border-neutral-800 hover:border-red-500/50 hover:text-red-400'
                    : 'text-black bg-skyBlue hover:bg-skyBlue-hover'
                }`}
              >
                {followingIds.has(u.id) ? t('following') : t('follow')}
              </button>
            </li>
          ))}
          {suggestions.length === 0 && (
            <li className="rounded-xl border border-neutral-800 bg-neutral-900/50 px-3 py-3 text-[11px] text-slate-500">
              {t('loadingUsers')}
            </li>
          )}
        </ul>
      </div>

      <div className="mt-6">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">{t('trendingProjects')}</h3>
          <TrendingUp className="w-4 h-4 text-skyBlue" />
        </div>
        <ul className="space-y-2">
          {projects.slice(0, 4).map((project) => {
            const joined = joinedProjectIds.has(project.id);
            return (
              <li
                key={project.id}
                className="flex items-center gap-3 rounded-xl border border-neutral-800 bg-neutral-900/50 px-3 py-2.5 hover:border-skyBlue/40 transition-colors duration-200"
              >
                <span className="w-8 h-8 rounded-lg bg-neutral-800 flex items-center justify-center">
                  <Rocket className="w-4 h-4 text-skyBlue" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-slate-100 truncate">{project.title}</span>
                  <span className="block text-[10px] text-slate-500 truncate">
                    {project.required_skills || t('openTeam')}
                  </span>
                </span>
                <button
                  onClick={() => onJoinProject?.(project.id)}
                  className={`text-[11px] font-bold px-2.5 py-1 rounded-lg transition-colors ${
                    joined
                      ? 'text-emerald-400 border border-emerald-500/30 bg-emerald-500/10'
                      : 'text-black bg-skyBlue hover:bg-skyBlue-hover'
                  }`}
                >
                  {joined ? t('joined') : t('joinAction')}
                </button>
              </li>
            );
          })}
          {projects.length === 0 && (
            <li className="rounded-xl border border-neutral-800 bg-neutral-900/50 px-3 py-3 text-[11px] text-slate-500">
              {t('loadingProjectsRight')}
            </li>
          )}
        </ul>
      </div>

      <div className="mt-6 rounded-2xl border border-neutral-800 bg-gradient-to-br from-neutral-900 to-skyBlue/10 p-4">
        <div className="flex items-center gap-2 text-skyBlue">
          <Sparkles className="w-4 h-4" />
          <span className="text-xs font-bold uppercase tracking-wider">{t('trendingNow')}</span>
        </div>
        <ul className="mt-3 space-y-2">
          {TRENDING_KEYS.map((key) => (
            <li key={key}>
              <button
                onClick={() => setActiveTab('explore')}
                className="group flex w-full items-center justify-between text-xs text-slate-300 hover:text-skyBlue transition-colors"
              >
                <span className="truncate">{t(key)}</span>
                <ArrowRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
              </button>
            </li>
          ))}
        </ul>
      </div>

      <footer className="mt-8 text-[10px] leading-relaxed text-neutral-600">
        <p className="flex flex-wrap gap-x-2 gap-y-1">
          {FOOTER_LINK_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveInfo(key)}
              className="hover:text-slate-400 transition-colors"
            >
              {t(key)}
            </button>
          ))}
        </p>
        <p className="mt-3">{t('feedFooter')}</p>
      </footer>
      {activeInfo && (
        <InfoModal
          linkKey={activeInfo}
          lang={lang}
          title={t(activeInfo)}
          onClose={() => setActiveInfo(null)}
          closeLabel={t('close')}
        />
      )}
    </aside>
  );
};