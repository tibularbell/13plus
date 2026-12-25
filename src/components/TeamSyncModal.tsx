import { User } from 'firebase/auth';
import {
  Check,
  Cloud,
  CloudOff,
  Copy,
  Download,
  LogIn,
  LogOut,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import {
  TeamMemberRecord,
  TeamMemberRole,
  TeamWorkspaceInfo,
  WorkspaceBackupPayload,
} from '../services/workspaceSync';

interface TeamSyncModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  authReady: boolean;
  hcode: string;
  onChangeHcode: (hcode: string) => void;
  activeTeam: TeamWorkspaceInfo | null;
  teamMemberCount: number;
  syncBusy: boolean;
  syncError: string | null;
  onGoogleLogin: () => Promise<void>;
  onGoogleLogout: () => Promise<void>;
  onCreateTeam: (name: string, hcode: string) => Promise<void>;
  onJoinTeam: (teamId: string, inviteCode: string) => Promise<void>;
  onSwitchToPersonal: () => Promise<void>;
  onExportBackup: () => void;
  onImportBackup: (payload: WorkspaceBackupPayload) => Promise<void>;
  teamMembers?: TeamMemberRecord[];
  currentUserRole?: TeamMemberRole | null;
  onUpdateMemberRole?: (memberUid: string, nextRole: 'editor' | 'viewer') => Promise<void>;
  onRemoveMember?: (memberUid: string) => Promise<void>;
}

const ROLE_LABELS: Record<TeamMemberRole, string> = {
  owner: 'หัวหน้าทีม (Owner)',
  editor: 'ผู้แก้ไข (Editor)',
  member: 'ผู้แก้ไข (Editor)',
  viewer: 'ผู้ดูอย่างเดียว (Viewer)',
};

export default function TeamSyncModal({
  open,
  onClose,
  user,
  authReady,
  hcode,
  onChangeHcode,
  activeTeam,
  teamMemberCount,
  syncBusy,
  syncError,
  onGoogleLogin,
  onGoogleLogout,
  onCreateTeam,
  onJoinTeam,
  onSwitchToPersonal,
  onExportBackup,
  onImportBackup,
  teamMembers = [],
  currentUserRole = null,
  onUpdateMemberRole,
  onRemoveMember,
}: TeamSyncModalProps) {
  const [teamMode, setTeamMode] = useState<'create' | 'join'>('create');
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamHcode, setNewTeamHcode] = useState(hcode || '11001');
  const [joinTeamId, setJoinTeamId] = useState('');
  const [joinInviteCode, setJoinInviteCode] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [localMsg, setLocalMsg] = useState<string | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  async function handleCopy(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  }

  async function handleRestoreFile(file: File) {
    setLocalMsg(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as WorkspaceBackupPayload;
      if (!parsed || parsed.version !== '13plus-workspace-v1') {
        throw new Error('ไฟล์สำรองข้อมูลไม่ตรงรูปแบบ 13Plus Workspace v1');
      }
      await onImportBackup(parsed);
      setLocalMsg('กู้คืนการตั้งค่าหน่วยบริการ รหัสปักหมุด และประวัติตรวจไฟล์เรียบร้อยแล้ว');
    } catch (err) {
      setLocalMsg(err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์สำรองข้อมูลได้');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="ซิงก์ทีม Cloud และสำรองข้อมูล"
    >
      <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2.5">
            <Cloud className="w-5 h-5 text-[#06444E]" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                ซิงก์ทีมหน่วยบริการ (Cloud) &amp; สำรองข้อมูล JSON
              </h2>
              <p className="text-xs text-slate-500">
                ใช้งานได้ทั้งแบบบันทึกในเครื่อง (ออฟไลน์) และล็อกอิน Google เพื่อซิงก์ร่วมกันหลายเครื่อง
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-900 cursor-pointer"
            aria-label="ปิดหน้าต่างซิงก์ข้อมูล"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Facility HCODE */}
          <div className="p-4 rounded-xl bg-[#F8FAFB] border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-slate-800">
                รหัสหน่วยบริการ 5 หลัก (HCODE) ประจำเครื่องนี้
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                ใช้สร้างโค้ด API 13Plus, เข้ารหัส x-sourceid-key และซิงก์เข้าทีม
              </p>
            </div>
            <input
              type="text"
              value={hcode}
              maxLength={9}
              onChange={(e) => onChangeHcode(e.target.value.replace(/\D/g, ''))}
              placeholder="เช่น 11001"
              className="w-32 px-3 py-2 text-sm font-mono font-semibold text-[#06444E] bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
            />
          </div>

          {/* Cloud Auth & Team Sync Section */}
          <div className="border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {user ? (
                  <Cloud className="w-5 h-5 text-emerald-600 shrink-0" aria-hidden="true" />
                ) : (
                  <CloudOff className="w-5 h-5 text-slate-400 shrink-0" aria-hidden="true" />
                )}
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    {!authReady
                      ? 'กำลังตรวจสอบสถานะบัญชี...'
                      : user
                        ? `เชื่อมต่อแล้ว: ${user.displayName || user.email}`
                        : 'โหมดใช้งานเฉพาะในเครื่อง (Local Mode)'}
                  </div>
                  <div className="text-xs text-slate-500">
                    {user
                      ? `${user.email} · ซิงก์โปรไฟล์ รหัสปักหมุด และคิวแก้ Reject ข้ามเครื่องอัตโนมัติ`
                      : 'ล็อกอินด้วย Google เพื่อซิงก์คิวติดตาม Reject และแชร์รหัสปักหมุดกับทีมเวชระเบียน/IT'}
                  </div>
                </div>
              </div>

              {user ? (
                <button
                  type="button"
                  disabled={syncBusy}
                  onClick={() => void onGoogleLogout()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ออกจากระบบ</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!authReady || syncBusy}
                  onClick={() => void onGoogleLogin()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-[#06444E] hover:bg-[#05363E] disabled:opacity-50 text-white cursor-pointer shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>เข้าสู่ระบบด้วย Google</span>
                </button>
              )}
            </div>

            {syncError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                {syncError}
              </div>
            )}

            {user && (
              <div className="pt-4 border-t border-slate-200 space-y-4">
                {activeTeam ? (
                  <div className="p-4 rounded-xl bg-[#06444E]/5 border border-[#06444E]/20 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#06444E]">
                          <Users className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>เวิร์กสเปซทีมที่กำลังเชื่อมต่อ</span>
                        </div>
                        <div className="text-base font-bold text-slate-900 mt-1">
                          {activeTeam.name} (HCODE {activeTeam.hcode})
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5 tabular-nums">
                          สมาชิกในทีม {teamMemberCount} คน · ซิงก์ข้อมูลคิว Reject และรหัสปักหมุดร่วมกันแบบเรียลไทม์
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={syncBusy}
                        onClick={() => void onSwitchToPersonal()}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                      >
                        สลับกลับโหมดส่วนตัว
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="p-2.5 rounded-lg bg-white border border-slate-200 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[11px] text-slate-500">Team ID สำหรับแชร์</div>
                          <div className="text-xs font-mono font-semibold text-slate-900 truncate">
                            {activeTeam.teamId}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleCopy('teamId', activeTeam.teamId)}
                          className="p-1.5 rounded border border-slate-200 text-slate-600 hover:text-[#06444E] cursor-pointer"
                          aria-label="คัดลอก Team ID"
                        >
                          {copiedKey === 'teamId' ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      <div className="p-2.5 rounded-lg bg-white border border-slate-200 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[11px] text-slate-500">รหัสเข้าร่วม (Invite Code)</div>
                          <div className="text-xs font-mono font-semibold text-[#06444E] truncate">
                            {activeTeam.inviteCode}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleCopy('inviteCode', activeTeam.inviteCode)}
                          className="p-1.5 rounded border border-slate-200 text-slate-600 hover:text-[#06444E] cursor-pointer"
                          aria-label="คัดลอกรหัสเชิญ"
                        >
                          {copiedKey === 'inviteCode' ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* RBAC Member List */}
                    <div className="pt-3 border-t border-[#06444E]/15 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                          <ShieldCheck className="w-3.5 h-3.5 text-[#06444E]" aria-hidden="true" />
                          <span>สิทธิ์สมาชิกในทีม (RBAC)</span>
                        </div>
                        {currentUserRole && (
                          <span className="text-[11px] font-medium text-[#06444E]">
                            สิทธิ์ของคุณ: {ROLE_LABELS[currentUserRole]}
                          </span>
                        )}
                      </div>

                      {teamMembers.length === 0 ? (
                        <div className="text-[11px] text-slate-500">
                          กำลังโหลดรายชื่อสมาชิกในทีม...
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white overflow-hidden">
                          {teamMembers.map((m) => {
                            const isSelf = user?.uid === m.memberUid;
                            const isOwnerRow = m.role === 'owner';
                            const canManage =
                              currentUserRole === 'owner' && !isOwnerRow && !isSelf;
                            return (
                              <div
                                key={m.memberUid}
                                className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <div className="font-semibold text-slate-900 truncate">
                                    {m.displayName || 'สมาชิกทีม'}{' '}
                                    {isSelf && (
                                      <span className="text-[10px] font-normal text-slate-500">
                                        (คุณ)
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[10px] text-slate-500 font-mono">
                                    {m.memberUid.slice(0, 10)}…
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  {canManage && onUpdateMemberRole ? (
                                    <select
                                      value={m.role === 'viewer' ? 'viewer' : 'editor'}
                                      disabled={syncBusy}
                                      onChange={(e) =>
                                        void onUpdateMemberRole(
                                          m.memberUid,
                                          e.target.value === 'viewer' ? 'viewer' : 'editor'
                                        )
                                      }
                                      aria-label={`เปลี่ยนสิทธิ์ของ ${m.displayName}`}
                                      className="px-2 py-1 text-[11px] font-medium bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:border-[#06444E]"
                                    >
                                      <option value="editor">ผู้แก้ไข (Editor)</option>
                                      <option value="viewer">ผู้ดูอย่างเดียว (Viewer)</option>
                                    </select>
                                  ) : (
                                    <span
                                      className={`text-[11px] font-medium ${
                                        isOwnerRow
                                          ? 'text-[#06444E] font-semibold'
                                          : m.role === 'viewer'
                                            ? 'text-amber-700'
                                            : 'text-slate-600'
                                      }`}
                                    >
                                      {ROLE_LABELS[m.role]}
                                    </span>
                                  )}

                                  {canManage && onRemoveMember && (
                                    <button
                                      type="button"
                                      disabled={syncBusy}
                                      onClick={() => void onRemoveMember(m.memberUid)}
                                      className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                                      aria-label={`นำ ${m.displayName} ออกจากทีม`}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-700">
                        สร้างหรือเข้าร่วมทีมหน่วยบริการเพื่อทำงานร่วมกันหลายเครื่อง
                      </span>
                      <div className="inline-flex p-0.5 bg-slate-100 rounded-lg border border-slate-200">
                        <button
                          type="button"
                          onClick={() => setTeamMode('create')}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                            teamMode === 'create' ? 'bg-white text-[#06444E] shadow-sm' : 'text-slate-600'
                          }`}
                        >
                          สร้างทีมใหม่
                        </button>
                        <button
                          type="button"
                          onClick={() => setTeamMode('join')}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                            teamMode === 'join' ? 'bg-white text-[#06444E] shadow-sm' : 'text-slate-600'
                          }`}
                        >
                          เข้าร่วมทีมที่มี
                        </button>
                      </div>
                    </div>

                    {teamMode === 'create' ? (
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                        <input
                          type="text"
                          value={newTeamName}
                          onChange={(e) => setNewTeamName(e.target.value)}
                          placeholder="ชื่อทีม/หน่วยบริการ เช่น รพ.สต.บ้านใหม่"
                          className="sm:col-span-6 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
                        />
                        <input
                          type="text"
                          value={newTeamHcode}
                          maxLength={9}
                          onChange={(e) => setNewTeamHcode(e.target.value.replace(/\D/g, ''))}
                          placeholder="HCODE 5 หลัก"
                          className="sm:col-span-3 px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
                        />
                        <button
                          type="button"
                          disabled={syncBusy || newTeamName.trim().length < 2 || newTeamHcode.length < 5}
                          onClick={() => void onCreateTeam(newTeamName, newTeamHcode)}
                          className="sm:col-span-3 px-3 py-2 text-xs font-medium rounded-lg bg-[#06444E] hover:bg-[#05363E] disabled:opacity-45 text-white cursor-pointer"
                        >
                          สร้างเวิร์กสเปซทีม
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                        <input
                          type="text"
                          value={joinTeamId}
                          onChange={(e) => setJoinTeamId(e.target.value)}
                          placeholder="วาง Team ID เช่น team_11001_ABCD"
                          className="sm:col-span-5 px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
                        />
                        <input
                          type="text"
                          value={joinInviteCode}
                          onChange={(e) => setJoinInviteCode(e.target.value.toUpperCase())}
                          placeholder="รหัสเข้าร่วม (Invite Code)"
                          className="sm:col-span-4 px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
                        />
                        <button
                          type="button"
                          disabled={syncBusy || !joinTeamId.trim() || joinInviteCode.trim().length < 6}
                          onClick={() => void onJoinTeam(joinTeamId, joinInviteCode)}
                          className="sm:col-span-3 px-3 py-2 text-xs font-medium rounded-lg bg-[#06444E] hover:bg-[#05363E] disabled:opacity-45 text-white cursor-pointer"
                        >
                          เข้าร่วมทีม
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Local Backup & Restore JSON */}
          <div className="border border-slate-200 rounded-xl p-5 space-y-3 bg-[#F8FAFB]">
            <div className="text-sm font-bold text-slate-900">
              สำรองและกู้คืนข้อมูลเป็นไฟล์ JSON (ออฟไลน์ / ย้ายเครื่อง)
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              บันทึกโปรไฟล์หน่วยบริการ รหัส HCODE รหัส PP ที่ปักหมุด และประวัติรายการคิวแก้ Reject ทั้งหมดเก็บไว้เป็นไฟล์สำรองได้ทันทีโดยไม่ต้องพึ่งอินเทอร์เน็ต
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onExportBackup}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-white border border-slate-300 hover:border-[#06444E] text-slate-800 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#06444E]" aria-hidden="true" />
                <span>ส่งออกไฟล์ตั้งค่า &amp; คิวงาน (.json)</span>
              </button>

              <input
                ref={backupInputRef}
                type="file"
                accept=".json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleRestoreFile(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#06444E] hover:bg-[#05363E] text-white cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>กู้คืนจากไฟล์สำรอง (.json)</span>
              </button>
            </div>

            {localMsg && (
              <div className="text-xs font-medium text-[#06444E] pt-1">{localMsg}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
