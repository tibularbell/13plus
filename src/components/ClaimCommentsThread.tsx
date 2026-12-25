import { User } from 'firebase/auth';
import { History, MessageSquare, Send, Trash2 } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import {
  ClaimCommentRecord,
  addClaimCommentCloud,
  deleteClaimCommentCloud,
  subscribeClaimCommentsRealtime,
} from '../services/workspaceSync';

interface ClaimCommentsThreadProps {
  claimId: string;
  user: User | null;
  activeTeamId: string;
}

const LOCAL_COMMENTS_STORAGE_KEY = 'pp13plus_local_claim_comments_v1';

function readLocalCommentsMap(): Record<string, ClaimCommentRecord[]> {
  try {
    const raw = localStorage.getItem(LOCAL_COMMENTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed as Record<string, ClaimCommentRecord[]>;
      }
    }
  } catch {
    // Ignore storage errors
  }
  return {};
}

export function appendLocalClaimAuditComment(
  claimId: string,
  kind: 'comment' | 'status_change',
  text: string,
  authorName = 'บันทึกในเครื่อง'
): ClaimCommentRecord {
  const map = readLocalCommentsMap();
  const list = Array.isArray(map[claimId]) ? map[claimId] : [];
  const entry: ClaimCommentRecord = {
    id: `lcmt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    authorUid: 'local',
    authorName,
    kind,
    text: text.trim().slice(0, 500),
    createdAtIso: new Date().toISOString(),
  };
  map[claimId] = [...list, entry].slice(-50);
  try {
    localStorage.setItem(LOCAL_COMMENTS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
  return entry;
}

export default function ClaimCommentsThread({
  claimId,
  user,
  activeTeamId,
}: ClaimCommentsThreadProps) {
  const [comments, setComments] = useState<ClaimCommentRecord[]>([]);
  const [draftText, setDraftText] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isCloudClaim = Boolean(
    user?.uid && !claimId.startsWith('local_') && !claimId.startsWith('rep_')
  );

  useEffect(() => {
    setErrorMsg(null);
    if (!isCloudClaim || !user?.uid) {
      const map = readLocalCommentsMap();
      setComments(Array.isArray(map[claimId]) ? map[claimId] : []);
      return;
    }

    const unsub = subscribeClaimCommentsRealtime(
      user.uid,
      activeTeamId,
      claimId,
      (items) => {
        setComments(items);
      },
      (err) => {
        setErrorMsg(err.message);
      }
    );

    return () => unsub();
  }, [claimId, isCloudClaim, user?.uid, activeTeamId]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const clean = draftText.trim();
    if (!clean) return;

    setSending(true);
    setErrorMsg(null);
    try {
      if (isCloudClaim && user) {
        await addClaimCommentCloud(user, activeTeamId, claimId, 'comment', clean);
      } else {
        const entry = appendLocalClaimAuditComment(
          claimId,
          'comment',
          clean,
          user?.displayName || 'เจ้าหน้าที่'
        );
        setComments((prev) => [...prev, entry]);
      }
      setDraftText('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ส่งข้อความไม่สำเร็จ');
    } finally {
      setSending(false);
    }
  }

  async function handleDelete(commentId: string) {
    if (isCloudClaim && user) {
      await deleteClaimCommentCloud(user.uid, activeTeamId, claimId, commentId);
      return;
    }
    const map = readLocalCommentsMap();
    const nextList = (map[claimId] || []).filter((c) => c.id !== commentId);
    map[claimId] = nextList;
    try {
      localStorage.setItem(LOCAL_COMMENTS_STORAGE_KEY, JSON.stringify(map));
    } catch {
      // Ignore storage errors
    }
    setComments(nextList);
  }

  return (
    <div className="mt-3 pt-3 border-t border-slate-100 space-y-3">
      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <MessageSquare className="w-3.5 h-3.5 text-[#06444E]" aria-hidden="true" />
          <span>คอมเมนต์ทีม &amp; ประวัติการเปลี่ยนแปลง ({comments.length})</span>
        </span>
        <span className="text-slate-400">
          {isCloudClaim ? 'ซิงก์ทีมเรียลไทม์' : 'เก็บประวัติในเครื่อง'}
        </span>
      </div>

      {errorMsg && (
        <div className="p-2 rounded-lg bg-red-50 border border-red-200 text-[11px] text-red-700">
          {errorMsg}
        </div>
      )}

      {comments.length === 0 ? (
        <div className="text-xs text-slate-400 py-1">
          ยังไม่มีข้อความโต้ตอบหรือประวัติการแก้เคสนี้
        </div>
      ) : (
        <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
          {comments.map((cmt) => {
            const isAudit = cmt.kind === 'status_change';
            const canDelete = !isCloudClaim || cmt.authorUid === user?.uid;

            return (
              <div
                key={cmt.id}
                className={`p-2.5 rounded-lg text-xs flex items-start justify-between gap-2 ${
                  isAudit
                    ? 'bg-slate-50 border border-slate-200/80 text-slate-600'
                    : 'bg-[#06444E]/4 border border-[#06444E]/15 text-slate-800'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    {isAudit ? (
                      <History className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                    ) : (
                      <MessageSquare className="w-3 h-3 text-[#06444E] shrink-0" aria-hidden="true" />
                    )}
                    <span className="font-semibold text-slate-900">{cmt.authorName}</span>
                    <span className="text-slate-400 font-mono tabular-nums">
                      {new Date(cmt.createdAtIso).toLocaleString('th-TH', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </span>
                  </div>
                  <p className="leading-relaxed break-words">{cmt.text}</p>
                </div>

                {canDelete && !isAudit && (
                  <button
                    type="button"
                    onClick={() => void handleDelete(cmt.id)}
                    className="p-1 rounded text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                    aria-label="ลบคอมเมนต์"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="flex items-center gap-2 no-print">
        <input
          type="text"
          value={draftText}
          maxLength={500}
          onChange={(e) => setDraftText(e.target.value)}
          placeholder="ฝากข้อความถึงทีม เช่น @ห้องLab ช่วยตรวจ TMLT 300120 ให้เคสนี้..."
          className="flex-1 px-3 py-1.5 text-xs bg-[#F8FAFB] border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
        />
        <button
          type="submit"
          disabled={sending || !draftText.trim()}
          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#06444E] hover:bg-[#05363E] disabled:opacity-45 text-white cursor-pointer shrink-0"
        >
          <Send className="w-3 h-3" aria-hidden="true" />
          <span>ส่ง</span>
        </button>
      </form>
    </div>
  );
}
