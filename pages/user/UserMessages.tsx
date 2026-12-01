import React, { useState, useEffect, useReducer, useRef, useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import { Send, Megaphone, ShieldCheck, Trash2, ArrowLeft, Calendar, History, Inbox, CheckCheck, RefreshCw } from 'lucide-react';
import {
  messagesMachineReducer,
  initialMessagesMachineState,
  MailboxMessage
} from '../../lib/machines/messagesMachine';

const PAGE_SIZE = 10;

const UserMessages = () => {
  const [state, dispatch] = useReducer(messagesMachineReducer, initialMessagesMachineState);
  const { tab, currentPage, view, fetchPhase, sendPhase, messages, unreadCount, totalCount } = state;

  // Form Input States
  const [subject, setSubject] = useState('');
  const [content, setContent] = useState('');
  const [replyContent, setReplyContent] = useState('');

  // Race-condition & unmount guards
  const requestSeqRef = useRef(0);
  const mountedRef = useRef(true);

  const selectedMessage = view.mode === 'detail' ? view.message : null;
  const showForm = view.mode === 'compose';
  const loading = fetchPhase.status === 'loading';
  const sending = sendPhase.status === 'sending';

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestSeqRef.current += 1;
    };
  }, []);

  const fetchMessages = useCallback(async (silent = false) => {
    const seq = ++requestSeqRef.current;
    dispatch({ type: 'FETCH_START', silent });

    try {
      const { data: { user }, error: authErr } = await supabase.auth.getUser();
      if (authErr) throw authErr;
      if (!user) {
        if (mountedRef.current && seq === requestSeqRef.current) {
          dispatch({ type: 'FETCH_ERROR', message: 'Please sign in to view your messages.' });
        }
        return;
      }

      const userJoinedAt = user.created_at;

      const [readRes, hiddenRes, unreadRes] = await Promise.all([
        supabase.from('font_message_reads').select('message_id').eq('user_id', user.id),
        supabase.from('font_message_hides').select('message_id').eq('user_id', user.id),
        supabase
          .from('font_messages')
          .select('id, recipient_id, is_read, created_at')
          .or(`recipient_id.eq.${user.id},and(recipient_id.is.null,created_at.gte.${userJoinedAt})`)
      ]);

      if (!mountedRef.current || seq !== requestSeqRef.current) return;

      const readIds = readRes.data?.map(r => r.message_id) || [];
      const hiddenIds = hiddenRes.data?.map(h => h.message_id) || [];

      const actualUnread = unreadRes.data?.filter(m => {
        if (hiddenIds.includes(m.id)) return false;
        return m.recipient_id === null ? !readIds.includes(m.id) : !m.is_read;
      }).length || 0;

      let query = supabase.from('font_messages').select('*', { count: 'exact' });
      if (tab === 'inbox') {
        query = query.or(`recipient_id.eq.${user.id},and(recipient_id.is.null,created_at.gte.${userJoinedAt})`);
      } else {
        query = query.eq('sender_id', user.id);
      }

      const { data, count, error } = await query
        .order('created_at', { ascending: false })
        .range(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE - 1);

      if (error) throw error;
      if (!mountedRef.current || seq !== requestSeqRef.current) return;

      const processed: MailboxMessage[] = (data || []).map((m: any) => ({
        ...m,
        is_actually_read: m.recipient_id === null ? readIds.includes(m.id) : m.is_read
      }));

      const filtered = tab === 'inbox' ? processed.filter(m => !hiddenIds.includes(m.id)) : processed;
      dispatch({
        type: 'FETCH_SUCCESS',
        messages: filtered,
        unreadCount: actualUnread,
        totalCount: count || 0
      });
    } catch (err: any) {
      console.error('[UserMessages] FETCH_ERROR:', err);
      if (mountedRef.current && seq === requestSeqRef.current) {
        dispatch({
          type: 'FETCH_ERROR',
          message: err?.message || 'Failed to load messages. Please try again.'
        });
      }
    }
  }, [tab, currentPage]);

  useEffect(() => {
    fetchMessages(false);
  }, [fetchMessages]);

  // Tab visibility resilience: silently refresh inbox when user returns to tab
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchMessages(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [fetchMessages]);

  const markAsRead = async (message: MailboxMessage) => {
    dispatch({ type: 'OPEN_DETAIL', message });
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      if (tab === 'inbox' && !message.is_actually_read) {
        if (message.recipient_id === null) {
          const { error } = await supabase.from('font_message_reads').insert([{ user_id: user.id, message_id: message.id }]);
          if (error) console.warn('[UserMessages] Mark broadcast read warning:', error.message);
        } else {
          const { error } = await supabase.from('font_messages').update({ is_read: true }).eq('id', message.id);
          if (error) console.warn('[UserMessages] Mark direct read warning:', error.message);
        }
        fetchMessages(true);
      }
    } catch (err) {
      console.error('[UserMessages] markAsRead error:', err);
    }
  };

  const handleSend = async (e: React.FormEvent, isReply = false) => {
    e.preventDefault();
    if (sending) return;
    dispatch({ type: 'SEND_START' });

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('AUTH_SESSION_MISSING');

      const { data: admin, error: adminErr } = await supabase.from('fontadmin').select('id').limit(1).single();
      if (adminErr || !admin) throw new Error('ADMIN_NOT_FOUND');

      const payload = isReply && selectedMessage ? {
        sender_id: user.id,
        recipient_id: admin.id,
        subject: `RE: ${selectedMessage.subject}`,
        content: replyContent,
        message_type: 'reply'
      } : {
        sender_id: user.id,
        recipient_id: admin.id,
        subject,
        content,
        message_type: 'support'
      };

      const { error } = await supabase.from('font_messages').insert([payload]);
      if (error) throw error;

      if (!mountedRef.current) return;
      setSubject('');
      setContent('');
      setReplyContent('');
      dispatch({ type: 'SEND_SUCCESS', message: 'MESSAGE_SENT' });
      fetchMessages(true);
    } catch (err: any) {
      console.error('[UserMessages] SEND_ERROR:', err);
      if (mountedRef.current) {
        dispatch({ type: 'SEND_ERROR', message: err?.message || 'FAILED_TO_SEND' });
      }
    }
  };

  const handleDelete = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!confirm('Remove this message from your inbox?')) return;
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase.from('font_message_hides').insert([{ user_id: user.id, message_id: id }]);
      if (error) throw error;

      if (mountedRef.current) {
        dispatch({ type: 'REMOVE_MESSAGE_OPTIMISTIC', id });
        fetchMessages(true);
      }
    } catch (err: any) {
      console.error('[UserMessages] DELETE_ERROR:', err);
      if (mountedRef.current) {
        dispatch({ type: 'SEND_ERROR', message: err?.message || 'FAILED_TO_DELETE' });
      }
    }
  };

  return (
    <div className="space-y-8 font-mono uppercase text-black">
      <div className="border-b-2 border-black pb-4 flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        {!selectedMessage && (
          <>
            <div>
              <h2 className="text-4xl font-black italic">MAILBOX</h2>
              <p className="text-[10px] opacity-40">COMMUNICATION_CENTER</p>
            </div>
            <div className="flex gap-2 w-full md:w-auto">
              <div className="flex border-2 border-black bg-white">
                {/* TAB INBOX DENGAN FLOATING BADGE */}
                <button 
                  onClick={() => dispatch({ type: 'SWITCH_TAB', tab: 'inbox' })} 
                  className={`px-6 py-2 text-[10px] font-black flex items-center gap-2 relative transition-all ${tab === 'inbox' ? 'bg-black text-white' : 'hover:bg-gray-100'}`}
                >
                  <Inbox size={14}/> INBOX
                  {unreadCount > 0 && (
                    <span className="absolute -top-3 -right-2 bg-red-600 text-white text-[8px] font-black px-1.5 py-0.5 border-2 border-black animate-pulse">
                      {unreadCount}
                    </span>
                  )}
                </button>
                <button onClick={() => dispatch({ type: 'SWITCH_TAB', tab: 'sent' })} className={`px-6 py-2 text-[10px] font-black border-l-2 border-black flex items-center gap-2 transition-all ${tab === 'sent' ? 'bg-black text-white' : 'hover:bg-gray-100'}`}>
                  <History size={14}/> SENT
                </button>
              </div>
              <button onClick={() => dispatch({ type: showForm ? 'CLOSE_COMPOSE' : 'OPEN_COMPOSE' })} className="bg-black text-white px-6 py-2 text-[10px] font-black border-2 border-black ml-auto">
                {showForm ? 'CLOSE' : 'NEW_TICKET'}
              </button>
            </div>
          </>
        )}
      </div>

      {sendPhase.status === 'success' && (
        <div role="status" className="border-2 border-black bg-emerald-100 px-4 py-3 text-xs font-black flex items-center justify-between">
          <span>{sendPhase.message}</span>
          <button onClick={() => dispatch({ type: 'CLEAR_FEEDBACK' })} className="underline text-[10px]">DISMISS</button>
        </div>
      )}

      {sendPhase.status === 'error' && (
        <div role="alert" className="border-2 border-red-600 bg-red-50 px-4 py-3 text-xs font-black text-red-700 flex items-center justify-between">
          <span>{sendPhase.message}</span>
          <button onClick={() => dispatch({ type: 'CLEAR_FEEDBACK' })} className="underline text-[10px]">DISMISS</button>
        </div>
      )}

      {selectedMessage ? (
        /* DETAIL VIEW */
        <div className="border-2 border-black bg-white animate-in slide-in-from-bottom-2">
          <div className="p-4 border-b-2 border-black flex justify-between items-center bg-gray-50">
            <button onClick={() => dispatch({ type: 'CLOSE_DETAIL' })} className="flex items-center gap-2 font-black text-[10px] hover:underline cursor-pointer">
              <ArrowLeft size={14} /> BACK_TO_LIST
            </button>
            {tab === 'inbox' && <button onClick={() => handleDelete(selectedMessage.id)} className="text-red-500 p-2 hover:bg-red-50 transition-all"><Trash2 size={18} /></button>}
          </div>
          <div className="p-8 space-y-6">
            <div className="space-y-1">
              <span className="text-[10px] font-black opacity-40 flex items-center gap-2 italic"><Calendar size={12}/> {new Date(selectedMessage.created_at).toLocaleString()}</span>
              <h3 className="text-2xl font-black italic break-words">{selectedMessage.subject}</h3>
            </div>
            <p className="text-sm font-bold leading-relaxed pt-6 border-t border-black/10 whitespace-pre-wrap">{selectedMessage.content}</p>
            {tab === 'inbox' && selectedMessage.recipient_id && (
              <form onSubmit={(e) => handleSend(e, true)} className="mt-8 pt-8 border-t-2 border-black space-y-4">
                <p className="text-[10px] font-black italic text-blue-600 flex items-center gap-2"><Send size={12}/> QUICK_REPLY_TO_OFFICIAL</p>
                <textarea placeholder="TYPE RESPONSE..." rows={4} value={replyContent} onChange={e => setReplyContent(e.target.value)} className="w-full border-2 border-black p-3 text-xs font-bold outline-none focus:bg-blue-50 resize-none" required />
                <button disabled={sending} className="bg-black text-white px-8 py-3 font-black text-[10px] transition-all">
                  {sending ? 'SENDING...' : 'SEND_REPLY'}
                </button>
              </form>
            )}
          </div>
        </div>
      ) : showForm ? (
        /* CREATE FORM */
        <form onSubmit={(e) => handleSend(e)} className="border-2 border-black p-6 bg-white space-y-4">
          <input type="text" placeholder="SUBJECT" value={subject} onChange={e => setSubject(e.target.value)} className="w-full border-2 border-black p-3 text-xs font-bold outline-none focus:bg-yellow-50" required />
          <textarea placeholder="MESSAGE..." rows={5} value={content} onChange={e => setContent(e.target.value)} className="w-full border-2 border-black p-3 text-xs font-bold outline-none focus:bg-yellow-50 resize-none" required />
          <button disabled={sending} className="w-full bg-black text-white p-4 font-black text-xs transition-all">
            {sending ? 'DISPATCHING...' : 'DISPATCH_TICKET'}
          </button>
        </form>
      ) : (
        /* LIST VIEW */
        <div className="space-y-4">
          <div className="space-y-2">
            {loading ? <div className="animate-pulse font-black text-xs italic">SYNCING_STREAMS...</div> : 
             fetchPhase.status === 'error' ? (
              <div role="alert" className="p-10 border-2 border-red-600 bg-red-50 text-center space-y-3">
                <p className="text-xs font-black text-red-700">{fetchPhase.message}</p>
                <button onClick={() => fetchMessages(false)} className="bg-black text-white px-5 py-2 text-[10px] font-black inline-flex items-center gap-2">
                  <RefreshCw size={12} /> RETRY
                </button>
              </div>
             ) :
             messages.length === 0 ? <div className="p-20 border-2 border-dashed border-black text-center opacity-20 font-bold italic">NO_MESSAGES_FOUND</div> : (
              messages.map(m => (
                <div 
                  key={m.id} 
                  onClick={() => markAsRead(m)}
                  className={`border-2 border-black p-5 flex items-center justify-between group cursor-pointer transition-all ${!m.is_actually_read && tab === 'inbox' ? 'bg-blue-50 ring-2 ring-black' : 'bg-white hover:bg-black hover:text-white'} ${m.message_type === 'broadcast' ? 'bg-yellow-400 text-black hover:bg-yellow-500' : ''}`}
                >
                  <div className="overflow-hidden space-y-1">
                    <span className="text-[9px] font-black uppercase flex items-center gap-1">
                      {m.message_type === 'broadcast' ? <Megaphone size={10}/> : <ShieldCheck size={10}/>} {m.message_type}
                      {!m.is_actually_read && tab === 'inbox' && <span className="bg-red-600 text-white px-1 ml-2 animate-pulse">NEW</span>}
                      {m.is_actually_read && tab === 'inbox' && <CheckCheck size={12} className="text-green-600 ml-1"/>}
                    </span>
                    <h4 className={`text-sm font-black truncate ${!m.is_actually_read && tab === 'inbox' ? 'underline' : ''}`}>{m.subject}</h4>
                    <p className="text-[10px] font-bold opacity-50 truncate group-hover:text-white/60">{m.content.substring(0, 80)}...</p>
                  </div>
                  {tab === 'inbox' && <button onClick={(e) => handleDelete(m.id, e)} className="p-2 opacity-0 group-hover:opacity-100 text-red-500 transition-all hover:scale-110"><Trash2 size={16} /></button>}
                </div>
              ))
            )}
          </div>
          {totalCount > PAGE_SIZE && (
            <div className="flex justify-center items-center gap-4 pt-4 font-black text-[10px]">
              <button disabled={currentPage === 0} onClick={() => dispatch({ type: 'SET_PAGE', page: currentPage - 1 })} className="border-2 border-black p-2 disabled:opacity-30 active:bg-black active:text-white transition-all">PREV</button>
              <span>{currentPage + 1} / {Math.ceil(totalCount / PAGE_SIZE)}</span>
              <button disabled={(currentPage + 1) * PAGE_SIZE >= totalCount} onClick={() => dispatch({ type: 'SET_PAGE', page: currentPage + 1 })} className="border-2 border-black p-2 disabled:opacity-30 active:bg-black active:text-white transition-all">NEXT</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default UserMessages;