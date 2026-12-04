import React, { useState, useEffect, useRef, useCallback } from 'react';
import { X, Search, Maximize2, Square, PenSquare } from 'lucide-react';
import { chatService } from '@/src/services/chat.service';
import { ActiveChatColumn } from './ActiveChatColumn';
import { ConversationListItem } from './ConversationListItem';
import { Conversation, ChatMessage } from '@/src/types/chat.types';
import { useUIStore } from '@/src/stores/useUIStore';
import { useAppStore } from '@/src/stores/useAppStore';
import { useQuery } from '@tanstack/react-query';
import { loveService } from '@/src/services/loveService';
import { ProfileAvatar } from '@/src/components/ui/ProfileAvatar';
import { cn } from '@/src/lib/utils';

type Tab = 'messages' | 'profils';
const DEMO_CONVERSATIONS: Conversation[] = [
  { id: 'demo-awa', name: 'Awa Diallo', username: 'awa-seed', avatar: '', culture: 'Sénégal · Danse et poésie', lang: 'FR / WO', online: true, lastMsg: 'Tu as vu les photos du festival ?', timeAgo: '2 min', unreadCount: 2, glow: 'violet', level: 12, bio: 'J’aime les contes et les rythmes.', country: 'Sénégal', posts: [], tribes: ['Culture & Traditions'], sharedMedia: [] },
  { id: 'demo-kofi', name: 'Kofi Mensah', username: 'kofi-seed', avatar: '', culture: 'Ghana · Tissage et contes', lang: 'EN / FR', online: false, lastMsg: 'On partage une recette ce week-end ?', timeAgo: '1 h', unreadCount: 0, glow: 'turquoise', level: 8, bio: 'Tisserand, conteur.', country: 'Ghana', posts: [], tribes: ['Langues & Diaspora'], sharedMedia: [] },
  { id: 'demo-lea', name: 'Léa Martin', username: 'lea-seed', avatar: '', culture: 'France · Cuisine du monde', lang: 'FR / EN', online: true, lastMsg: 'Merci pour la recommandation !', timeAgo: '1 j', unreadCount: 0, glow: 'orange', level: 5, bio: 'Musique et cuisine.', country: 'France', posts: [], tribes: ['Cuisine du Monde'], sharedMedia: [] },
];

const DEMO_MESSAGES: Record<string, ChatMessage[]> = {
  'demo-awa': [
    { id: 'dm1', senderId: 'awa', senderName: 'Awa Diallo', text: 'Bonjour ! Tu connais le festival de danse à Dakar ?', time: '10:24' },
    { id: 'dm2', senderId: 'me', senderName: 'Moi', text: 'Salut Awa ! Oui, j’ai vu les affiches, c’est magnifique.', time: '10:26' },
    { id: 'dm3', senderId: 'awa', senderName: 'Awa Diallo', text: 'Tu as vu les photos du festival ?', time: '10:28' },
  ],
  'demo-kofi': [
    { id: 'dm4', senderId: 'kofi', senderName: 'Kofi Mensah', text: 'Je prépare un tissage traditionnel, tu veux voir ?', time: '09:12' },
    { id: 'dm5', senderId: 'me', senderName: 'Moi', text: 'Oui, montre-moi !', time: '09:15' },
    { id: 'dm6', senderId: 'kofi', senderName: 'Kofi Mensah', text: 'On partage une recette ce week-end ?', time: '09:20' },
  ],
  'demo-lea': [
    { id: 'dm7', senderId: 'lea', senderName: 'Léa Martin', text: 'Ta recette de igname était délicieuse !', time: '18:02' },
    { id: 'dm8', senderId: 'me', senderName: 'Moi', text: 'Merci ! Je t’envoie la version avec épices.', time: '18:10' },
    { id: 'dm9', senderId: 'lea', senderName: 'Léa Martin', text: 'Merci pour la recommandation !', time: '18:14' },
  ],
};


export const ChatPopup: React.FC = () => {
  const {
    isChatOpen, closeChat, chatScope, setChatScope, loveConversationIds, markLoveConversation,
    pendingConversationId, clearPendingConversation,
  } = useUIStore();
  const meId = useAppStore((s) => s.currentUser.id);
  const popupRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<Tab>('messages');
  const [expanded, setExpanded] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messagesMap, setMessagesMap] = useState<Record<string, ChatMessage[]>>({});
  const [search, setSearch] = useState('');
  const [loadingConversations, setLoadingConversations] = useState(false);
  const activeConversation = conversations.find((c) => c.id === activeId) ?? null;
  const activeMessages = activeId ? messagesMap[activeId] || [] : [];
  const totalUnread = conversations.reduce((sum, c) => sum + c.unreadCount, 0);

  useEffect(() => { const handleOutside = (e: MouseEvent) => { if (popupRef.current && !popupRef.current.contains(e.target as Node)) closeChat(); }; if (isChatOpen) document.addEventListener('mousedown', handleOutside); return () => document.removeEventListener('mousedown', handleOutside); }, [isChatOpen, closeChat]);

  const loadConversations = useCallback(async () => { setLoadingConversations(true); try { const list = await chatService.getConversations(); setConversations(list.length > 0 ? list : DEMO_CONVERSATIONS); } catch { setConversations(DEMO_CONVERSATIONS); } finally { setLoadingConversations(false); } }, []);
  useEffect(() => { if (isChatOpen) void loadConversations(); }, [isChatOpen, loadConversations]);

  // Les matchs Love ont une conversation dédiée côté backend : on les range dans l'onglet Love.
  const { data: loveMatches = [] } = useQuery({
    queryKey: ['love-active'],
    queryFn: loveService.fetchActiveMatches,
    enabled: isChatOpen,
    staleTime: 1000 * 60 * 2,
  });
  useEffect(() => {
    loveMatches.forEach((match) => {
      if (match.conversationId) markLoveConversation(match.conversationId);
    });
  }, [loveMatches, markLoveConversation]);

  const loadMessages = useCallback(async (conversationId: string) => {
    try {
      const msgs = conversationId.startsWith('demo-') ? DEMO_MESSAGES[conversationId] ?? [] : await chatService.getMessages(conversationId);
      const normalized = msgs.map((m) => m.senderId === meId ? { ...m, senderId: 'me' } : m);
      setMessagesMap((prev) => ({ ...prev, [conversationId]: normalized }));
      await chatService.markRead(conversationId);
      setConversations((prev) => prev.map((c) => c.id === conversationId ? { ...c, unreadCount: 0 } : c));
    } catch { /* keep current messages */ }
  }, [meId]);

  const openConversation = useCallback((id: string) => { setActiveId(id); setTab('messages'); if (!expanded) setExpanded(true); void loadMessages(id); }, [expanded, loadMessages]);
  const refreshActive = useCallback(() => { if (activeId) void loadMessages(activeId); void loadConversations(); }, [activeId, loadConversations, loadMessages]);

  // Une action « Message » sur un profil ouvre directement la bonne conversation.
  useEffect(() => {
    if (!isChatOpen || !pendingConversationId || loadingConversations) return;
    if (!conversations.some((c) => c.id === pendingConversationId)) return;
    openConversation(pendingConversationId);
    clearPendingConversation();
  }, [isChatOpen, pendingConversationId, loadingConversations, conversations, openConversation, clearPendingConversation]);

  const handleSendMessage = async (text: string, replyToId?: string) => {
    if (!activeId) return;
    const optimisticId = `local-${Date.now()}`;
    const optimisticMsg: ChatMessage = { id: optimisticId, senderId: 'me', senderName: 'Moi', text, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), replyToId: replyToId ?? null };
    setMessagesMap((prev) => ({ ...prev, [activeId]: [...(prev[activeId] || []), optimisticMsg] }));
    setConversations((prev) => prev.map((c) => c.id === activeId ? { ...c, lastMsg: text, timeAgo: 'now' } : c));
    try {
      const sentMsg = await chatService.sendMessage(activeId, text, replyToId);
      setMessagesMap((prev) => ({ ...prev, [activeId]: [...(prev[activeId] || []).filter((m) => m.id !== optimisticId), { ...sentMsg, senderId: 'me' }] }));
    } catch { setMessagesMap((prev) => ({ ...prev, [activeId]: (prev[activeId] || []).filter((m) => m.id !== optimisticId) })); }
  };

  const filteredConversations = conversations.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase()) || c.country.toLowerCase().includes(search.toLowerCase()) || c.tribes.some((t) => t.toLowerCase().includes(search.toLowerCase())));
  const sizeClasses = expanded ? 'w-[min(600px,calc(100vw-1.5rem))] h-[min(780px,calc(100dvh-1.5rem))]' : 'w-[min(460px,calc(100vw-1.5rem))] h-[min(660px,calc(100dvh-1.5rem))]';

  return isChatOpen ? <div ref={popupRef} className={cn('fixed bottom-3 right-3 sm:bottom-4 sm:right-4 z-50 bg-white dark:bg-zinc-950 border border-app-border dark:border-zinc-800 rounded-[24px] shadow-2xl flex flex-col overflow-hidden', sizeClasses)}>
    <div className="shrink-0 flex items-center justify-between px-5 py-3.5 border-b border-app-border dark:border-zinc-800 bg-white dark:bg-zinc-950"><h2 className="font-black text-lg text-app-black dark:text-zinc-100 flex items-center gap-2">Messages</h2><div className="flex items-center gap-1.5">{activeConversation && <button onClick={() => { setActiveId(null); setExpanded(false); }} className="w-8 h-8 rounded-full flex items-center justify-center text-app-gray hover:bg-zinc-100 dark:hover:bg-zinc-900" title="Retour"><Square className="w-4 h-4" /></button>}<button onClick={() => setExpanded((v) => !v)} className="w-8 h-8 rounded-full flex items-center justify-center text-app-gray hover:bg-zinc-100 dark:hover:bg-zinc-900" title="Agrandir"><Maximize2 className="w-4 h-4" /></button><button onClick={closeChat} className="w-8 h-8 rounded-full flex items-center justify-center text-app-gray hover:bg-zinc-100 dark:hover:bg-zinc-900" title="Fermer"><X className="w-4 h-4" /></button></div></div>
    <div className="flex-1 min-h-0 overflow-hidden">
      {tab === 'messages' && (activeConversation ? <ActiveChatColumn partner={activeConversation} messages={activeMessages} onSendMessage={handleSendMessage} onRefresh={refreshActive} onBack={() => { setActiveId(null); setExpanded(false); }} /> : <div className="flex flex-col h-full"><div className="flex items-center gap-2 px-4 pt-3 pb-2 shrink-0"><div className="relative flex-1"><Search className="absolute left-3 top-2.5 w-4 h-4 text-app-gray" /><input type="text" placeholder="Rechercher..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full bg-zinc-50 dark:bg-zinc-900 border border-app-border/60 dark:border-zinc-800 rounded-full py-2.5 pl-10 pr-4 text-sm outline-none" /></div></div><div className="flex-1 overflow-y-auto px-2 pb-3 hide-scrollbar">{loadingConversations ? <div className="text-center py-10 text-sm text-app-gray">Chargement...</div> : filteredConversations.length > 0 ? filteredConversations.map((c) => <ConversationListItem key={c.id} conversation={c} isActive={c.id === activeId} onClick={() => openConversation(c.id)} />) : <div className="text-center py-10 text-sm text-app-gray">Aucune conversation trouvée.</div>}</div></div>)}
      {tab === 'profils' && <ProfilesTab conversations={conversations} onMessage={openConversation} onBack={() => setTab('messages')} />}
    </div>
    {!activeConversation && tab === 'messages' && (
      <div className="shrink-0 flex justify-end px-4 py-3 bg-white dark:bg-zinc-950 border-t border-app-border/60 dark:border-zinc-800">
        <button type="button" onClick={() => setTab('profils')} title="Nouveau message" className="w-10 h-10 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-black dark:text-zinc-100 flex items-center justify-center cursor-pointer shadow-lg">
          <PenSquare className="w-4 h-4" />
        </button>
      </div>
    )}
  </div> : null;
};

const ProfilesTab: React.FC<{ conversations: Conversation[]; onMessage: (id: string) => void; onBack: () => void }> = ({ conversations, onMessage, onBack }) => {
  const [query, setQuery] = useState('');
  const filtered = conversations.filter((p) => p.name.toLowerCase().includes(query.toLowerCase()) || p.country.toLowerCase().includes(query.toLowerCase()) || p.culture.toLowerCase().includes(query.toLowerCase()));
  return <div className="flex flex-col h-full"><div className="flex items-center gap-2 px-4 pt-3 pb-2"><button type="button" onClick={onBack} className="w-9 h-9 rounded-full bg-zinc-50 dark:bg-zinc-900 border border-app-border flex items-center justify-center"><X className="w-4 h-4" /></button><div className="relative flex-1"><Search className="absolute left-3 top-2.5 w-4 h-4 text-app-gray" /><input type="text" placeholder="Rechercher un profil..." value={query} onChange={(e) => setQuery(e.target.value)} className="w-full bg-zinc-50 dark:bg-zinc-900 border border-app-border rounded-full py-2.5 pl-10 pr-4 text-sm outline-none" /></div></div><div className="flex-1 overflow-y-auto px-2 pb-3 space-y-1">{filtered.length > 0 ? filtered.map((p) => <div key={p.id} className="flex items-center gap-3 p-3 rounded-2xl hover:bg-zinc-50 dark:hover:bg-zinc-900"><div className="relative shrink-0"><ProfileAvatar src={p.avatar} alt={p.name} size="md" glow={p.glow} level={p.level} />{p.online && <span className="absolute top-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white dark:border-zinc-950" />}</div><div className="flex-1 min-w-0"><div className="flex items-center justify-between gap-2"><span className="font-bold text-sm truncate">{p.name}</span><span className="text-xs font-bold text-[#e77259]">{p.country.split(' ')[0]}</span></div><p className="text-xs text-app-gray truncate">{p.culture}</p><p className="text-xs text-app-gray line-clamp-2 mt-0.5">{p.bio}</p></div><button type="button" onClick={() => onMessage(p.id)} className="shrink-0 px-4 py-2 rounded-full bg-[#e77259] text-white text-xs font-bold">Message</button></div>) : <div className="text-center py-10 text-sm text-app-gray">Aucun profil trouvé.</div>}</div></div>;
};
