import { User, signInWithPopup, signOut } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { FacilityProfileId } from '../data/ppGuideData';
import { OperationType, auth, db, googleProvider, handleFirestoreError } from '../firebase';

export type ClaimTrackerStatus = 'pending_fix' | 'ready_to_send' | 'submitted_uat' | 'resolved';

export type HisMappingCodeType = 'lab' | 'drug' | 'pp';

export interface HisCodeMappingRecord {
  id: string;
  hisCode: string;
  codeType: HisMappingCodeType;
  hisName: string;
  standardCode: string;
  updatedByUid: string;
  updatedByName: string;
  updatedAtIso: string;
}

export interface ClaimAuditRecord {
  id: string;
  seq: string;
  cidMasked: string;
  dateServ: string;
  activityCode: string;
  diagCode: string;
  status: ClaimTrackerStatus;
  errorCount: number;
  warningCount: number;
  estimatedBaht: number;
  summary: string;
  resolutionNote: string;
  payloadPreview: string;
  createdByUid: string;
  createdByName: string;
  resolvedByName: string;
  updatedByUid?: string;
  lastActionNote?: string;
  updatedAtIso: string;
}

export type TeamMemberRole = 'owner' | 'editor' | 'member' | 'viewer';

export interface TeamMemberRecord {
  memberUid: string;
  role: TeamMemberRole;
  displayName: string;
  joinedAtIso: string;
}

export interface TeamWorkspaceInfo {
  teamId: string;
  name: string;
  hcode: string;
  inviteCode: string;
  facilityProfileId: FacilityProfileId;
  ownerUid: string;
  pinnedActivityIds: string[];
}

export interface UserWorkspaceCloudSettings {
  facilityProfileId: FacilityProfileId;
  hcode: string;
  pinnedActivityIds: string[];
  activeTeamId: string;
}

export type PpRecallCategory = 'anc' | 'child' | 'cancer' | 'ncd' | 'fp' | 'tb';
export type PpRecallStatus = 'upcoming' | 'overdue' | 'contacted' | 'completed';

export interface PpRecallRecord {
  id: string;
  patientLabel: string;
  cidMasked: string;
  phoneHint: string;
  category: PpRecallCategory;
  activityCode: string;
  dueDate: string;
  status: PpRecallStatus;
  estimatedBaht: number;
  note: string;
  createdByUid: string;
  createdByName: string;
  updatedByUid: string;
  updatedByName: string;
  updatedAtIso: string;
}

export type ClaimCommentKind = 'comment' | 'status_change';

export interface ClaimCommentRecord {
  id: string;
  authorUid: string;
  authorName: string;
  kind: ClaimCommentKind;
  text: string;
  createdAtIso: string;
}

export interface RepRoundSummaryRecord {
  id: string;
  repNo: string;
  monthKey: string;
  sourceName: string;
  totalCount: number;
  paidCount: number;
  partialCount: number;
  rejectCount: number;
  totalClaimAmt: number;
  totalPaidAmt: number;
  totalDeniedAmt: number;
  topRejectCodes: string;
  savedByUid: string;
  savedByName: string;
  updatedAtIso: string;
}

export interface CustomBundleRuleRecord {
  id: string;
  title: string;
  triggerType: 'any' | 'activity' | 'diag_prefix';
  triggerValue: string;
  sex: 'all' | '2' | '1';
  minAgeYears: number;
  maxAgeYears: number;
  targetActivityCode: string;
  note: string;
  enabled: boolean;
}

export interface ApiTransactionLogRecord {
  id: string;
  mode: 'dry-run' | 'proxy';
  env: 'uat' | 'prod';
  endpoint: string;
  hcode: string;
  seq: string;
  httpStatus: number;
  latencyMs: number;
  statusLabel: string;
  summary: string;
  actorUid: string;
  actorName: string;
  createdAtIso: string;
}

export interface SharedSnapshotMonthRow {
  monthKey: string;
  claimAmt: number;
  paidAmt: number;
  deniedAmt: number;
  totalCount: number;
  rejectOrPartialCount: number;
}

export interface SharedSnapshotTopError {
  code: string;
  count: number;
}

export interface SharedTeamSnapshotRecord {
  id: string;
  ownerUid: string;
  ownerName: string;
  facilityLabel: string;
  hcode: string;
  selectedMonthLabel: string;
  monthlyGoalBaht: number;
  totalClaimAmt: number;
  totalPaidAmt: number;
  totalDeniedAmt: number;
  payRatePct: number;
  rejectRatePct: number;
  pendingRejectCount: number;
  overdueRecallCount: number;
  recoverableRecallBaht: number;
  opportunityPotentialBaht: number;
  monthlySeries: SharedSnapshotMonthRow[];
  topRejectCodes: SharedSnapshotTopError[];
  createdAtIso: string;
}

export interface WorkspaceBackupPayload {
  version: '13plus-workspace-v1';
  exportedAt: string;
  facilityProfileId: FacilityProfileId;
  hcode: string;
  pinnedActivityIds: string[];
  localClaims: ClaimAuditRecord[];
  hisMappings?: HisCodeMappingRecord[];
  repRounds?: RepRoundSummaryRecord[];
  recalls?: PpRecallRecord[];
  monthlyGoalBaht?: number;
  customBundleRules?: CustomBundleRuleRecord[];
}

export function maskCid(rawCid: unknown): string {
  const digits = String(rawCid ?? '').replace(/\D/g, '');
  if (digits.length === 13) {
    return `${digits.slice(0, 1)}-${digits.slice(1, 5)}-xxxxx-${digits.slice(10, 12)}-${digits.slice(12)}`;
  }
  if (!digits) return 'ไม่ระบุ CID';
  return digits.slice(0, 20);
}

export function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
}

export async function signInWithGoogleTeam(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutTeam(): Promise<void> {
  await signOut(auth);
}

export async function syncUserProfilePrivate(user: User): Promise<void> {
  const path = `users/${user.uid}/private/profile`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'private', 'profile'), {
      ownerUid: user.uid,
      displayName: (user.displayName || 'เจ้าหน้าที่หน่วยบริการ').slice(0, 100),
      email: (user.email || '').slice(0, 160),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function loadUserSettingsCloud(uid: string): Promise<UserWorkspaceCloudSettings | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      facilityProfileId: (d.facilityProfileId as FacilityProfileId) || 'rpst',
      hcode: typeof d.hcode === 'string' ? d.hcode : '11001',
      pinnedActivityIds: Array.isArray(d.pinnedActivityIds) ? d.pinnedActivityIds.slice(0, 8) : [],
      activeTeamId: typeof d.activeTeamId === 'string' ? d.activeTeamId : '',
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveUserSettingsCloud(
  uid: string,
  settings: UserWorkspaceCloudSettings
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await setDoc(doc(db, 'users', uid), {
      ownerUid: uid,
      facilityProfileId: settings.facilityProfileId,
      hcode: settings.hcode.replace(/\D/g, '').slice(0, 9),
      pinnedActivityIds: settings.pinnedActivityIds.slice(0, 8),
      activeTeamId: sanitizeId(settings.activeTeamId).slice(0, 64),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function createTeamWorkspace(params: {
  user: User;
  name: string;
  hcode: string;
  facilityProfileId: FacilityProfileId;
  pinnedActivityIds: string[];
}): Promise<TeamWorkspaceInfo> {
  const cleanHcode = params.hcode.replace(/\D/g, '').slice(0, 9).padEnd(5, '0');
  const randomSuffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  const teamId = sanitizeId(`team_${cleanHcode}_${randomSuffix}`);
  const inviteCode = `${cleanHcode}${Math.random().toString(36).slice(2, 6).toUpperCase()}`
    .replace(/[^A-Z0-9]/g, 'X')
    .slice(0, 12);

  const path = `teams/${teamId}`;
  try {
    const batch = writeBatch(db);
    const teamRef = doc(db, 'teams', teamId);
    const memberRef = doc(db, 'teams', teamId, 'members', params.user.uid);
    const userRef = doc(db, 'users', params.user.uid);

    batch.set(teamRef, {
      name: params.name.trim().slice(0, 100) || `ทีมหน่วยบริการ ${cleanHcode}`,
      hcode: cleanHcode,
      inviteCode,
      facilityProfileId: params.facilityProfileId,
      ownerUid: params.user.uid,
      pinnedActivityIds: params.pinnedActivityIds.slice(0, 8),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(memberRef, {
      memberUid: params.user.uid,
      role: 'owner',
      displayName: (params.user.displayName || 'ผู้ดูแลทีม').slice(0, 100),
      inviteCodeUsed: inviteCode,
      joinedAt: serverTimestamp(),
    });

    batch.set(userRef, {
      ownerUid: params.user.uid,
      facilityProfileId: params.facilityProfileId,
      hcode: cleanHcode,
      pinnedActivityIds: params.pinnedActivityIds.slice(0, 8),
      activeTeamId: teamId,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    return {
      teamId,
      name: params.name.trim().slice(0, 100) || `ทีมหน่วยบริการ ${cleanHcode}`,
      hcode: cleanHcode,
      inviteCode,
      facilityProfileId: params.facilityProfileId,
      ownerUid: params.user.uid,
      pinnedActivityIds: params.pinnedActivityIds.slice(0, 8),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function joinTeamWorkspace(params: {
  user: User;
  teamId: string;
  inviteCode: string;
  fallbackFacilityProfileId: FacilityProfileId;
  fallbackHcode: string;
  fallbackPinnedIds: string[];
}): Promise<TeamWorkspaceInfo> {
  const cleanTeamId = sanitizeId(params.teamId.trim());
  const cleanInvite = params.inviteCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 24);
  const memberPath = `teams/${cleanTeamId}/members/${params.user.uid}`;

  try {
    await setDoc(doc(db, 'teams', cleanTeamId, 'members', params.user.uid), {
      memberUid: params.user.uid,
      role: 'editor',
      displayName: (params.user.displayName || 'สมาชิกทีม').slice(0, 100),
      inviteCodeUsed: cleanInvite,
      joinedAt: serverTimestamp(),
    });

    const teamSnap = await getDoc(doc(db, 'teams', cleanTeamId));
    if (!teamSnap.exists()) {
      throw new Error('ไม่พบทีมงานนี้ในระบบ');
    }
    const td = teamSnap.data();
    const teamInfo: TeamWorkspaceInfo = {
      teamId: cleanTeamId,
      name: String(td.name ?? 'ทีมงานหน่วยบริการ'),
      hcode: String(td.hcode ?? params.fallbackHcode),
      inviteCode: String(td.inviteCode ?? cleanInvite),
      facilityProfileId: (td.facilityProfileId as FacilityProfileId) || params.fallbackFacilityProfileId,
      ownerUid: String(td.ownerUid ?? ''),
      pinnedActivityIds: Array.isArray(td.pinnedActivityIds)
        ? td.pinnedActivityIds.slice(0, 8)
        : params.fallbackPinnedIds,
    };

    await saveUserSettingsCloud(params.user.uid, {
      facilityProfileId: teamInfo.facilityProfileId,
      hcode: teamInfo.hcode,
      pinnedActivityIds: teamInfo.pinnedActivityIds,
      activeTeamId: cleanTeamId,
    });

    return teamInfo;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, memberPath);
  }
}

export async function loadTeamWorkspace(teamId: string): Promise<TeamWorkspaceInfo | null> {
  const cleanTeamId = sanitizeId(teamId);
  if (!cleanTeamId) return null;
  const path = `teams/${cleanTeamId}`;
  try {
    const snap = await getDoc(doc(db, 'teams', cleanTeamId));
    if (!snap.exists()) return null;
    const td = snap.data();
    return {
      teamId: cleanTeamId,
      name: String(td.name ?? 'ทีมหน่วยบริการ'),
      hcode: String(td.hcode ?? '11001'),
      inviteCode: String(td.inviteCode ?? ''),
      facilityProfileId: (td.facilityProfileId as FacilityProfileId) || 'rpst',
      ownerUid: String(td.ownerUid ?? ''),
      pinnedActivityIds: Array.isArray(td.pinnedActivityIds) ? td.pinnedActivityIds.slice(0, 8) : [],
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function loadTeamMemberCount(teamId: string): Promise<number> {
  const cleanTeamId = sanitizeId(teamId);
  if (!cleanTeamId) return 0;
  const path = `teams/${cleanTeamId}/members`;
  try {
    const snap = await getDocs(query(collection(db, 'teams', cleanTeamId, 'members'), limit(30)));
    return snap.size;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export function subscribeTeamMembersRealtime(
  teamId: string,
  onData: (members: TeamMemberRecord[]) => void,
  onPermissionError?: (err: Error) => void
): () => void {
  const cleanTeamId = sanitizeId(teamId);
  if (!cleanTeamId) return () => {};
  const colPath = `teams/${cleanTeamId}/members`;
  const q = query(collection(db, 'teams', cleanTeamId, 'members'), limit(40));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: TeamMemberRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        const rawRole = String(data.role ?? 'editor');
        const role: TeamMemberRole =
          rawRole === 'owner' ||
          rawRole === 'editor' ||
          rawRole === 'member' ||
          rawRole === 'viewer'
            ? rawRole
            : 'editor';
        const ts = data.joinedAt;
        const joinedAtIso =
          ts instanceof Timestamp ? ts.toDate().toISOString() : new Date().toISOString();
        return {
          memberUid: String(data.memberUid ?? d.id),
          role,
          displayName: String(data.displayName ?? 'สมาชิกทีม'),
          joinedAtIso,
        };
      });
      items.sort((a, b) => {
        const order: Record<TeamMemberRole, number> = {
          owner: 0,
          editor: 1,
          member: 1,
          viewer: 2,
        };
        return order[a.role] - order[b.role];
      });
      onData(items);
    },
    (error) => {
      if (onPermissionError) {
        try {
          handleFirestoreError(error, OperationType.LIST, colPath);
        } catch (wrapped) {
          onPermissionError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, colPath);
      }
    }
  );
}

export async function updateTeamMemberRoleCloud(
  teamId: string,
  memberUid: string,
  nextRole: 'editor' | 'viewer'
): Promise<void> {
  const cleanTeamId = sanitizeId(teamId);
  const cleanMemberUid = sanitizeId(memberUid);
  const path = `teams/${cleanTeamId}/members/${cleanMemberUid}`;
  try {
    await updateDoc(doc(db, 'teams', cleanTeamId, 'members', cleanMemberUid), {
      role: nextRole,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function removeTeamMemberCloud(teamId: string, memberUid: string): Promise<void> {
  const cleanTeamId = sanitizeId(teamId);
  const cleanMemberUid = sanitizeId(memberUid);
  const path = `teams/${cleanTeamId}/members/${cleanMemberUid}`;
  try {
    await deleteDoc(doc(db, 'teams', cleanTeamId, 'members', cleanMemberUid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function updateTeamSharedSettings(
  teamId: string,
  facilityProfileId: FacilityProfileId,
  pinnedActivityIds: string[]
): Promise<void> {
  const cleanTeamId = sanitizeId(teamId);
  if (!cleanTeamId) return;
  const path = `teams/${cleanTeamId}`;
  try {
    await updateDoc(doc(db, 'teams', cleanTeamId), {
      facilityProfileId,
      pinnedActivityIds: pinnedActivityIds.slice(0, 8),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

function getClaimCollectionPath(uid: string, activeTeamId: string): string {
  return activeTeamId ? `teams/${activeTeamId}/claims` : `users/${uid}/claims`;
}

function mapDocToClaimRecord(id: string, data: Record<string, unknown>): ClaimAuditRecord {
  const ts = data.updatedAt;
  let updatedAtIso = new Date().toISOString();
  if (ts instanceof Timestamp) {
    updatedAtIso = ts.toDate().toISOString();
  }
  return {
    id,
    seq: String(data.seq ?? '-'),
    cidMasked: String(data.cidMasked ?? '-'),
    dateServ: String(data.dateServ ?? '-'),
    activityCode: String(data.activityCode ?? '-'),
    diagCode: String(data.diagCode ?? '-'),
    status: (data.status as ClaimTrackerStatus) || 'pending_fix',
    errorCount: Number(data.errorCount ?? 0),
    warningCount: Number(data.warningCount ?? 0),
    estimatedBaht: Number(data.estimatedBaht ?? 0),
    summary: String(data.summary ?? ''),
    resolutionNote: String(data.resolutionNote ?? ''),
    payloadPreview: String(data.payloadPreview ?? ''),
    createdByUid: String(data.createdByUid ?? ''),
    createdByName: String(data.createdByName ?? 'เจ้าหน้าที่'),
    resolvedByName: String(data.resolvedByName ?? ''),
    updatedByUid: typeof data.updatedByUid === 'string' ? data.updatedByUid : undefined,
    lastActionNote: typeof data.lastActionNote === 'string' ? data.lastActionNote : undefined,
    updatedAtIso,
  };
}

export function subscribeClaimsRealtime(
  uid: string,
  activeTeamId: string,
  onData: (items: ClaimAuditRecord[]) => void,
  onPermissionError?: (err: Error) => void
): () => void {
  const colPath = getClaimCollectionPath(uid, activeTeamId);
  const colRef = activeTeamId
    ? collection(db, 'teams', activeTeamId, 'claims')
    : collection(db, 'users', uid, 'claims');
  const q = query(colRef, orderBy('updatedAt', 'desc'), limit(50));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => mapDocToClaimRecord(d.id, d.data()));
      onData(items);
    },
    (error) => {
      if (onPermissionError) {
        try {
          handleFirestoreError(error, OperationType.LIST, colPath);
        } catch (wrapped) {
          onPermissionError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, colPath);
      }
    }
  );
}

export async function addClaimAuditCloud(
  user: User,
  activeTeamId: string,
  item: Omit<ClaimAuditRecord, 'id' | 'createdByUid' | 'createdByName' | 'updatedAtIso'>
): Promise<string> {
  const claimId = sanitizeId(`clm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const colPath = getClaimCollectionPath(user.uid, activeTeamId);
  const docRef = activeTeamId
    ? doc(db, 'teams', activeTeamId, 'claims', claimId)
    : doc(db, 'users', user.uid, 'claims', claimId);

  try {
    await setDoc(docRef, {
      seq: (item.seq || 'NO-SEQ').slice(0, 64),
      cidMasked: item.cidMasked.slice(0, 20),
      dateServ: (item.dateServ || '-').slice(0, 20),
      activityCode: (item.activityCode || '-').slice(0, 24),
      diagCode: (item.diagCode || '-').slice(0, 16),
      status: item.status,
      errorCount: Math.max(0, Number(item.errorCount) || 0),
      warningCount: Math.max(0, Number(item.warningCount) || 0),
      estimatedBaht: Math.max(0, Number(item.estimatedBaht) || 0),
      summary: item.summary.slice(0, 500),
      resolutionNote: item.resolutionNote.slice(0, 500),
      payloadPreview: item.payloadPreview.slice(0, 8000),
      createdByUid: user.uid,
      createdByName: (user.displayName || 'เจ้าหน้าที่').slice(0, 100),
      resolvedByName: item.resolvedByName.slice(0, 100),
      updatedByUid: user.uid,
      lastActionNote: (
        item.lastActionNote || `สร้างรายการโดย ${user.displayName || 'เจ้าหน้าที่'}`
      ).slice(0, 200),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return claimId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `${colPath}/${claimId}`);
  }
}

export async function updateClaimAuditCloud(
  user: User,
  activeTeamId: string,
  claimId: string,
  patch: {
    status: ClaimTrackerStatus;
    resolutionNote: string;
    errorCount: number;
    warningCount: number;
    summary: string;
    payloadPreview: string;
    lastActionNote?: string;
  }
): Promise<void> {
  const cleanId = sanitizeId(claimId);
  const colPath = getClaimCollectionPath(user.uid, activeTeamId);
  const docRef = activeTeamId
    ? doc(db, 'teams', activeTeamId, 'claims', cleanId)
    : doc(db, 'users', user.uid, 'claims', cleanId);

  const editorName = (user.displayName || 'เจ้าหน้าที่').slice(0, 100);
  const statusThai: Record<ClaimTrackerStatus, string> = {
    pending_fix: 'ค้างแก้ไข',
    ready_to_send: 'แก้ไขพร้อมส่ง',
    submitted_uat: 'ส่ง UAT แล้ว',
    resolved: 'ปิดงานแล้ว',
  };

  try {
    await updateDoc(docRef, {
      status: patch.status,
      resolutionNote: patch.resolutionNote.slice(0, 500),
      resolvedByName: editorName,
      updatedByUid: user.uid,
      lastActionNote: (
        patch.lastActionNote || `อัปเดตสถานะเป็น "${statusThai[patch.status]}" โดย ${editorName}`
      ).slice(0, 200),
      errorCount: Math.max(0, Number(patch.errorCount) || 0),
      warningCount: Math.max(0, Number(patch.warningCount) || 0),
      summary: patch.summary.slice(0, 500),
      payloadPreview: patch.payloadPreview.slice(0, 8000),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `${colPath}/${cleanId}`);
  }
}

export async function deleteClaimAuditCloud(
  uid: string,
  activeTeamId: string,
  claimId: string
): Promise<void> {
  const cleanId = sanitizeId(claimId);
  const colPath = getClaimCollectionPath(uid, activeTeamId);
  const docRef = activeTeamId
    ? doc(db, 'teams', activeTeamId, 'claims', cleanId)
    : doc(db, 'users', uid, 'claims', cleanId);

  try {
    await deleteDoc(docRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${colPath}/${cleanId}`);
  }
}

function getMappingCollectionPath(uid: string, activeTeamId: string): string {
  return activeTeamId ? `teams/${activeTeamId}/mappings` : `users/${uid}/mappings`;
}

function mapDocToHisMapping(id: string, data: Record<string, unknown>): HisCodeMappingRecord {
  const ts = data.updatedAt;
  let updatedAtIso = new Date().toISOString();
  if (ts instanceof Timestamp) {
    updatedAtIso = ts.toDate().toISOString();
  }
  const ct = String(data.codeType ?? 'lab');
  const codeType: HisMappingCodeType = ct === 'drug' || ct === 'pp' ? ct : 'lab';
  return {
    id,
    hisCode: String(data.hisCode ?? ''),
    codeType,
    hisName: String(data.hisName ?? ''),
    standardCode: String(data.standardCode ?? ''),
    updatedByUid: String(data.updatedByUid ?? ''),
    updatedByName: String(data.updatedByName ?? 'เจ้าหน้าที่'),
    updatedAtIso,
  };
}

export function subscribeMappingsRealtime(
  uid: string,
  activeTeamId: string,
  onData: (items: HisCodeMappingRecord[]) => void,
  onPermissionError?: (err: Error) => void
): () => void {
  const colPath = getMappingCollectionPath(uid, activeTeamId);
  const colRef = activeTeamId
    ? collection(db, 'teams', activeTeamId, 'mappings')
    : collection(db, 'users', uid, 'mappings');
  const q = query(colRef, orderBy('updatedAt', 'desc'), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => mapDocToHisMapping(d.id, d.data()));
      onData(items);
    },
    (error) => {
      if (onPermissionError) {
        try {
          handleFirestoreError(error, OperationType.LIST, colPath);
        } catch (wrapped) {
          onPermissionError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, colPath);
      }
    }
  );
}

export async function saveHisCodeMappingCloud(
  user: User,
  activeTeamId: string,
  entry: {
    id?: string;
    hisCode: string;
    codeType: HisMappingCodeType;
    hisName: string;
    standardCode: string;
  }
): Promise<string> {
  const mappingId = entry.id
    ? sanitizeId(entry.id)
    : sanitizeId(`map_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const colPath = getMappingCollectionPath(user.uid, activeTeamId);
  const docRef = activeTeamId
    ? doc(db, 'teams', activeTeamId, 'mappings', mappingId)
    : doc(db, 'users', user.uid, 'mappings', mappingId);

  const editorName = (user.displayName || 'เจ้าหน้าที่').slice(0, 100);
  try {
    const existingSnap = await getDoc(docRef);
    const payloadBase = {
      hisCode: entry.hisCode.trim().slice(0, 40),
      codeType: entry.codeType,
      hisName: entry.hisName.trim().slice(0, 150),
      standardCode: entry.standardCode.trim().slice(0, 24),
      updatedByUid: user.uid,
      updatedByName: editorName,
      updatedAt: serverTimestamp(),
    };
    if (existingSnap.exists()) {
      await updateDoc(docRef, payloadBase);
    } else {
      await setDoc(docRef, {
        ...payloadBase,
        createdAt: serverTimestamp(),
      });
    }
    return mappingId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${colPath}/${mappingId}`);
  }
}

export async function deleteHisCodeMappingCloud(
  uid: string,
  activeTeamId: string,
  mappingId: string
): Promise<void> {
  const cleanId = sanitizeId(mappingId);
  const colPath = getMappingCollectionPath(uid, activeTeamId);
  const docRef = activeTeamId
    ? doc(db, 'teams', activeTeamId, 'mappings', cleanId)
    : doc(db, 'users', uid, 'mappings', cleanId);

  try {
    await deleteDoc(docRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${colPath}/${cleanId}`);
  }
}

function getRepRoundCollectionPath(uid: string, activeTeamId: string): string {
  return activeTeamId ? `teams/${activeTeamId}/repRounds` : `users/${uid}/repRounds`;
}

function mapDocToRepRound(id: string, data: Record<string, unknown>): RepRoundSummaryRecord {
  const ts = data.updatedAt;
  let updatedAtIso = new Date().toISOString();
  if (ts instanceof Timestamp) {
    updatedAtIso = ts.toDate().toISOString();
  }
  return {
    id,
    repNo: String(data.repNo ?? ''),
    monthKey: String(data.monthKey ?? ''),
    sourceName: String(data.sourceName ?? ''),
    totalCount: Number(data.totalCount ?? 0),
    paidCount: Number(data.paidCount ?? 0),
    partialCount: Number(data.partialCount ?? 0),
    rejectCount: Number(data.rejectCount ?? 0),
    totalClaimAmt: Number(data.totalClaimAmt ?? 0),
    totalPaidAmt: Number(data.totalPaidAmt ?? 0),
    totalDeniedAmt: Number(data.totalDeniedAmt ?? 0),
    topRejectCodes: String(data.topRejectCodes ?? ''),
    savedByUid: String(data.savedByUid ?? ''),
    savedByName: String(data.savedByName ?? 'เจ้าหน้าที่'),
    updatedAtIso,
  };
}

export function subscribeRepRoundsRealtime(
  uid: string,
  activeTeamId: string,
  onData: (items: RepRoundSummaryRecord[]) => void,
  onPermissionError?: (err: Error) => void
): () => void {
  const colPath = getRepRoundCollectionPath(uid, activeTeamId);
  const colRef = activeTeamId
    ? collection(db, 'teams', activeTeamId, 'repRounds')
    : collection(db, 'users', uid, 'repRounds');
  const q = query(colRef, orderBy('updatedAt', 'desc'), limit(60));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => mapDocToRepRound(d.id, d.data()));
      onData(items);
    },
    (error) => {
      if (onPermissionError) {
        try {
          handleFirestoreError(error, OperationType.LIST, colPath);
        } catch (wrapped) {
          onPermissionError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, colPath);
      }
    }
  );
}

export async function saveRepRoundSummaryCloud(
  user: User,
  activeTeamId: string,
  entry: Omit<RepRoundSummaryRecord, 'id' | 'savedByUid' | 'savedByName' | 'updatedAtIso'> & {
    id?: string;
  }
): Promise<string> {
  const safeRepSlug = entry.repNo.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 28) || 'rep';
  const roundId = entry.id
    ? sanitizeId(entry.id)
    : sanitizeId(`rep_${entry.monthKey}_${safeRepSlug}_${Date.now().toString(36)}`);
  const colPath = getRepRoundCollectionPath(user.uid, activeTeamId);
  const docRef = activeTeamId
    ? doc(db, 'teams', activeTeamId, 'repRounds', roundId)
    : doc(db, 'users', user.uid, 'repRounds', roundId);

  const safeMonth = /^\d{4}-\d{2}$/.test(entry.monthKey)
    ? entry.monthKey
    : new Date().toISOString().slice(0, 7);

  try {
    const existingSnap = await getDoc(docRef);
    const payloadBase = {
      repNo: entry.repNo.trim().slice(0, 40) || 'REP-BATCH',
      monthKey: safeMonth,
      sourceName: entry.sourceName.trim().slice(0, 150),
      totalCount: Math.max(0, Math.round(Number(entry.totalCount) || 0)),
      paidCount: Math.max(0, Math.round(Number(entry.paidCount) || 0)),
      partialCount: Math.max(0, Math.round(Number(entry.partialCount) || 0)),
      rejectCount: Math.max(0, Math.round(Number(entry.rejectCount) || 0)),
      totalClaimAmt: Math.max(0, Number(entry.totalClaimAmt) || 0),
      totalPaidAmt: Math.max(0, Number(entry.totalPaidAmt) || 0),
      totalDeniedAmt: Math.max(0, Number(entry.totalDeniedAmt) || 0),
      topRejectCodes: entry.topRejectCodes.trim().slice(0, 200) || '-',
      savedByUid: user.uid,
      savedByName: (user.displayName || 'เจ้าหน้าที่').slice(0, 100),
      updatedAt: serverTimestamp(),
    };
    if (existingSnap.exists()) {
      await updateDoc(docRef, payloadBase);
    } else {
      await setDoc(docRef, {
        ...payloadBase,
        createdAt: serverTimestamp(),
      });
    }
    return roundId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${colPath}/${roundId}`);
  }
}

export async function deleteRepRoundSummaryCloud(
  uid: string,
  activeTeamId: string,
  roundId: string
): Promise<void> {
  const cleanId = sanitizeId(roundId);
  const colPath = getRepRoundCollectionPath(uid, activeTeamId);
  const docRef = activeTeamId
    ? doc(db, 'teams', activeTeamId, 'repRounds', cleanId)
    : doc(db, 'users', uid, 'repRounds', cleanId);

  try {
    await deleteDoc(docRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${colPath}/${cleanId}`);
  }
}

// --- PP Recall & Follow-up Tracker ---

function getRecallCollectionPath(uid: string, activeTeamId: string): string {
  return activeTeamId ? `teams/${activeTeamId}/recalls` : `users/${uid}/recalls`;
}

function mapDocToPpRecall(id: string, data: Record<string, unknown>): PpRecallRecord {
  const ts = data.updatedAt;
  let updatedAtIso = new Date().toISOString();
  if (ts instanceof Timestamp) {
    updatedAtIso = ts.toDate().toISOString();
  }
  const catRaw = String(data.category ?? 'anc');
  const category: PpRecallCategory =
    catRaw === 'anc' ||
    catRaw === 'child' ||
    catRaw === 'cancer' ||
    catRaw === 'ncd' ||
    catRaw === 'fp' ||
    catRaw === 'tb'
      ? catRaw
      : 'anc';
  const statusRaw = String(data.status ?? 'upcoming');
  const status: PpRecallStatus =
    statusRaw === 'upcoming' ||
    statusRaw === 'overdue' ||
    statusRaw === 'contacted' ||
    statusRaw === 'completed'
      ? statusRaw
      : 'upcoming';

  return {
    id,
    patientLabel: String(data.patientLabel ?? 'ผู้รับบริการ'),
    cidMasked: String(data.cidMasked ?? ''),
    phoneHint: String(data.phoneHint ?? ''),
    category,
    activityCode: String(data.activityCode ?? '30011'),
    dueDate: String(data.dueDate ?? new Date().toISOString().slice(0, 10)),
    status,
    estimatedBaht: Number(data.estimatedBaht ?? 0),
    note: String(data.note ?? ''),
    createdByUid: String(data.createdByUid ?? ''),
    createdByName: String(data.createdByName ?? 'เจ้าหน้าที่'),
    updatedByUid: String(data.updatedByUid ?? ''),
    updatedByName: String(data.updatedByName ?? 'เจ้าหน้าที่'),
    updatedAtIso,
  };
}

export function subscribeRecallsRealtime(
  uid: string,
  activeTeamId: string,
  onData: (items: PpRecallRecord[]) => void,
  onPermissionError?: (err: Error) => void
): () => void {
  const colPath = getRecallCollectionPath(uid, activeTeamId);
  const colRef = activeTeamId
    ? collection(db, 'teams', activeTeamId, 'recalls')
    : collection(db, 'users', uid, 'recalls');
  const q = query(colRef, orderBy('updatedAt', 'desc'), limit(80));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => mapDocToPpRecall(d.id, d.data()));
      onData(items);
    },
    (error) => {
      if (onPermissionError) {
        try {
          handleFirestoreError(error, OperationType.LIST, colPath);
        } catch (wrapped) {
          onPermissionError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, colPath);
      }
    }
  );
}

export async function savePpRecallCloud(
  user: User,
  activeTeamId: string,
  entry: Omit<
    PpRecallRecord,
    'id' | 'createdByUid' | 'createdByName' | 'updatedByUid' | 'updatedByName' | 'updatedAtIso'
  > & { id?: string }
): Promise<string> {
  const recallId = entry.id
    ? sanitizeId(entry.id)
    : sanitizeId(`rcl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const colPath = getRecallCollectionPath(user.uid, activeTeamId);
  const docRef = activeTeamId
    ? doc(db, 'teams', activeTeamId, 'recalls', recallId)
    : doc(db, 'users', user.uid, 'recalls', recallId);

  const safeDueDate = /^\d{4}-\d{2}-\d{2}$/.test(entry.dueDate)
    ? entry.dueDate
    : new Date().toISOString().slice(0, 10);
  const editorName = (user.displayName || 'เจ้าหน้าที่').slice(0, 100);

  const updateFields = {
    patientLabel: (entry.patientLabel.trim() || 'ผู้รับบริการ').slice(0, 100),
    cidMasked: entry.cidMasked.trim().slice(0, 20),
    phoneHint: entry.phoneHint.trim().slice(0, 60),
    category: entry.category,
    activityCode: (entry.activityCode.trim() || '30011').slice(0, 24),
    dueDate: safeDueDate,
    status: entry.status,
    estimatedBaht: Math.max(0, Number(entry.estimatedBaht) || 0),
    note: entry.note.trim().slice(0, 300),
    updatedByUid: user.uid,
    updatedByName: editorName,
    updatedAt: serverTimestamp(),
  };

  try {
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      await updateDoc(docRef, updateFields);
    } else {
      await setDoc(docRef, {
        ...updateFields,
        createdByUid: user.uid,
        createdByName: editorName,
        createdAt: serverTimestamp(),
      });
    }
    return recallId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${colPath}/${recallId}`);
  }
}

export async function deletePpRecallCloud(
  uid: string,
  activeTeamId: string,
  recallId: string
): Promise<void> {
  const cleanId = sanitizeId(recallId);
  const colPath = getRecallCollectionPath(uid, activeTeamId);
  const docRef = activeTeamId
    ? doc(db, 'teams', activeTeamId, 'recalls', cleanId)
    : doc(db, 'users', uid, 'recalls', cleanId);

  try {
    await deleteDoc(docRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${colPath}/${cleanId}`);
  }
}

// --- Claim Case Comments & Audit Log ---

function getClaimCommentsPath(uid: string, activeTeamId: string, claimId: string): string {
  const cleanClaimId = sanitizeId(claimId);
  return activeTeamId
    ? `teams/${activeTeamId}/claims/${cleanClaimId}/comments`
    : `users/${uid}/claims/${cleanClaimId}/comments`;
}

export function subscribeClaimCommentsRealtime(
  uid: string,
  activeTeamId: string,
  claimId: string,
  onData: (items: ClaimCommentRecord[]) => void,
  onPermissionError?: (err: Error) => void
): () => void {
  const cleanClaimId = sanitizeId(claimId);
  const colPath = getClaimCommentsPath(uid, activeTeamId, cleanClaimId);
  const colRef = activeTeamId
    ? collection(db, 'teams', activeTeamId, 'claims', cleanClaimId, 'comments')
    : collection(db, 'users', uid, 'claims', cleanClaimId, 'comments');
  const q = query(colRef, orderBy('createdAt', 'asc'), limit(50));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ClaimCommentRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        const ts = data.createdAt;
        const createdAtIso =
          ts instanceof Timestamp ? ts.toDate().toISOString() : new Date().toISOString();
        return {
          id: d.id,
          authorUid: String(data.authorUid ?? ''),
          authorName: String(data.authorName ?? 'เจ้าหน้าที่'),
          kind: data.kind === 'status_change' ? 'status_change' : 'comment',
          text: String(data.text ?? ''),
          createdAtIso,
        };
      });
      onData(items);
    },
    (error) => {
      if (onPermissionError) {
        try {
          handleFirestoreError(error, OperationType.LIST, colPath);
        } catch (wrapped) {
          onPermissionError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, colPath);
      }
    }
  );
}

export async function addClaimCommentCloud(
  user: User,
  activeTeamId: string,
  claimId: string,
  kind: ClaimCommentKind,
  text: string
): Promise<string> {
  const cleanClaimId = sanitizeId(claimId);
  const commentId = sanitizeId(`cmt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const colPath = getClaimCommentsPath(user.uid, activeTeamId, cleanClaimId);
  const docRef = activeTeamId
    ? doc(db, 'teams', activeTeamId, 'claims', cleanClaimId, 'comments', commentId)
    : doc(db, 'users', user.uid, 'claims', cleanClaimId, 'comments', commentId);

  const safeText = text.trim().slice(0, 500);
  if (!safeText) {
    throw new Error('กรุณาระบุข้อความก่อนบันทึก');
  }

  try {
    await setDoc(docRef, {
      authorUid: user.uid,
      authorName: (user.displayName || 'เจ้าหน้าที่').slice(0, 100),
      kind,
      text: safeText,
      createdAt: serverTimestamp(),
    });
    return commentId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `${colPath}/${commentId}`);
  }
}

export async function deleteClaimCommentCloud(
  uid: string,
  activeTeamId: string,
  claimId: string,
  commentId: string
): Promise<void> {
  const cleanClaimId = sanitizeId(claimId);
  const cleanCommentId = sanitizeId(commentId);
  const colPath = getClaimCommentsPath(uid, activeTeamId, cleanClaimId);
  const docRef = activeTeamId
    ? doc(db, 'teams', activeTeamId, 'claims', cleanClaimId, 'comments', cleanCommentId)
    : doc(db, 'users', uid, 'claims', cleanClaimId, 'comments', cleanCommentId);

  try {
    await deleteDoc(docRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${colPath}/${cleanCommentId}`);
  }
}

// --- 13Plus API Transaction Audit History ---

function getApiLogsPath(uid: string, activeTeamId: string): string {
  return activeTeamId ? `teams/${activeTeamId}/apiLogs` : `users/${uid}/apiLogs`;
}

export function subscribeApiLogsRealtime(
  uid: string,
  activeTeamId: string,
  onData: (items: ApiTransactionLogRecord[]) => void,
  onPermissionError?: (err: Error) => void
): () => void {
  const colPath = getApiLogsPath(uid, activeTeamId);
  const colRef = activeTeamId
    ? collection(db, 'teams', activeTeamId, 'apiLogs')
    : collection(db, 'users', uid, 'apiLogs');
  const q = query(colRef, orderBy('createdAt', 'desc'), limit(40));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: ApiTransactionLogRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        const ts = data.createdAt;
        const createdAtIso =
          ts instanceof Timestamp ? ts.toDate().toISOString() : new Date().toISOString();
        return {
          id: d.id,
          mode: data.mode === 'proxy' ? 'proxy' : 'dry-run',
          env: data.env === 'prod' ? 'prod' : 'uat',
          endpoint: String(data.endpoint ?? '/stddataset/api/v2/create-std-data'),
          hcode: String(data.hcode ?? ''),
          seq: String(data.seq ?? ''),
          httpStatus: Number(data.httpStatus ?? 0),
          latencyMs: Number(data.latencyMs ?? 0),
          statusLabel: String(data.statusLabel ?? 'INFO'),
          summary: String(data.summary ?? ''),
          actorUid: String(data.actorUid ?? ''),
          actorName: String(data.actorName ?? 'เจ้าหน้าที่'),
          createdAtIso,
        };
      });
      onData(items);
    },
    (error) => {
      if (onPermissionError) {
        try {
          handleFirestoreError(error, OperationType.LIST, colPath);
        } catch (wrapped) {
          onPermissionError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      } else {
        handleFirestoreError(error, OperationType.LIST, colPath);
      }
    }
  );
}

export async function addApiTransactionLogCloud(
  user: User,
  activeTeamId: string,
  entry: Omit<ApiTransactionLogRecord, 'id' | 'actorUid' | 'actorName' | 'createdAtIso'>
): Promise<string> {
  const logId = sanitizeId(`tx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  const colPath = getApiLogsPath(user.uid, activeTeamId);
  const docRef = activeTeamId
    ? doc(db, 'teams', activeTeamId, 'apiLogs', logId)
    : doc(db, 'users', user.uid, 'apiLogs', logId);

  try {
    await setDoc(docRef, {
      mode: entry.mode,
      env: entry.env,
      endpoint: entry.endpoint.slice(0, 180) || '/stddataset/api/v2/create-std-data',
      hcode: entry.hcode.replace(/\D/g, '').slice(0, 9),
      seq: entry.seq.slice(0, 64),
      httpStatus: Math.max(0, Math.min(999, Math.round(entry.httpStatus))),
      latencyMs: Math.max(0, Math.round(entry.latencyMs)),
      statusLabel: entry.statusLabel.slice(0, 40) || 'INFO',
      summary: entry.summary.slice(0, 400),
      actorUid: user.uid,
      actorName: (user.displayName || 'เจ้าหน้าที่').slice(0, 100) || 'เจ้าหน้าที่',
      createdAt: serverTimestamp(),
    });
    return logId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `${colPath}/${logId}`);
  }
}

export async function deleteApiTransactionLogCloud(
  uid: string,
  activeTeamId: string,
  logId: string
): Promise<void> {
  const cleanId = sanitizeId(logId);
  const colPath = getApiLogsPath(uid, activeTeamId);
  const docRef = activeTeamId
    ? doc(db, 'teams', activeTeamId, 'apiLogs', cleanId)
    : doc(db, 'users', uid, 'apiLogs', cleanId);

  try {
    await deleteDoc(docRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${colPath}/${cleanId}`);
  }
}

// --- Read-Only Shareable Executive Team Snapshot ---

function generateUnguessableShareId(): string {
  const bytes = new Uint8Array(12);
  window.crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `rep_${hex}`;
}

export async function createSharedSnapshotCloud(
  user: User,
  payload: Omit<SharedTeamSnapshotRecord, 'id' | 'ownerUid' | 'ownerName' | 'createdAtIso'>
): Promise<string> {
  const shareId = generateUnguessableShareId();
  const docRef = doc(db, 'sharedSnapshots', shareId);
  const summaryJson = JSON.stringify({
    monthlySeries: payload.monthlySeries.slice(0, 12),
    topRejectCodes: payload.topRejectCodes.slice(0, 8),
  }).slice(0, 6000);

  try {
    await setDoc(docRef, {
      ownerUid: user.uid,
      ownerName: (user.displayName || 'เจ้าหน้าที่').slice(0, 100) || 'เจ้าหน้าที่',
      facilityLabel: payload.facilityLabel.slice(0, 120) || 'หน่วยบริการ PP',
      hcode: payload.hcode.replace(/\D/g, '').slice(0, 9),
      selectedMonthLabel: payload.selectedMonthLabel.slice(0, 60) || 'ทุกเดือน',
      monthlyGoalBaht: Math.max(0, Number(payload.monthlyGoalBaht) || 0),
      totalClaimAmt: Math.max(0, Number(payload.totalClaimAmt) || 0),
      totalPaidAmt: Math.max(0, Number(payload.totalPaidAmt) || 0),
      totalDeniedAmt: Math.max(0, Number(payload.totalDeniedAmt) || 0),
      payRatePct: Math.max(0, Number(payload.payRatePct) || 0),
      rejectRatePct: Math.max(0, Number(payload.rejectRatePct) || 0),
      pendingRejectCount: Math.max(0, Math.round(Number(payload.pendingRejectCount) || 0)),
      overdueRecallCount: Math.max(0, Math.round(Number(payload.overdueRecallCount) || 0)),
      recoverableRecallBaht: Math.max(0, Number(payload.recoverableRecallBaht) || 0),
      opportunityPotentialBaht: Math.max(0, Number(payload.opportunityPotentialBaht) || 0),
      summaryJson,
      createdAt: serverTimestamp(),
    });
    return shareId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `sharedSnapshots/${shareId}`);
  }
}

export async function fetchSharedSnapshotCloud(
  shareId: string
): Promise<SharedTeamSnapshotRecord | null> {
  const cleanId = sanitizeId(shareId);
  if (cleanId.length < 16) return null;
  const docRef = doc(db, 'sharedSnapshots', cleanId);
  try {
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    const data = snap.data();
    let monthlySeries: SharedSnapshotMonthRow[] = [];
    let topRejectCodes: SharedSnapshotTopError[] = [];
    try {
      const parsed = JSON.parse(String(data.summaryJson ?? '{}')) as {
        monthlySeries?: SharedSnapshotMonthRow[];
        topRejectCodes?: SharedSnapshotTopError[];
      };
      if (Array.isArray(parsed.monthlySeries)) monthlySeries = parsed.monthlySeries;
      if (Array.isArray(parsed.topRejectCodes)) topRejectCodes = parsed.topRejectCodes;
    } catch {
      // ignore summary parse fallback
    }
    const ts = data.createdAt;
    const createdAtIso =
      ts instanceof Timestamp ? ts.toDate().toISOString() : new Date().toISOString();
    return {
      id: snap.id,
      ownerUid: String(data.ownerUid ?? ''),
      ownerName: String(data.ownerName ?? 'เจ้าหน้าที่'),
      facilityLabel: String(data.facilityLabel ?? 'หน่วยบริการ PP'),
      hcode: String(data.hcode ?? ''),
      selectedMonthLabel: String(data.selectedMonthLabel ?? 'ทุกเดือน'),
      monthlyGoalBaht: Number(data.monthlyGoalBaht ?? 0),
      totalClaimAmt: Number(data.totalClaimAmt ?? 0),
      totalPaidAmt: Number(data.totalPaidAmt ?? 0),
      totalDeniedAmt: Number(data.totalDeniedAmt ?? 0),
      payRatePct: Number(data.payRatePct ?? 0),
      rejectRatePct: Number(data.rejectRatePct ?? 0),
      pendingRejectCount: Number(data.pendingRejectCount ?? 0),
      overdueRecallCount: Number(data.overdueRecallCount ?? 0),
      recoverableRecallBaht: Number(data.recoverableRecallBaht ?? 0),
      opportunityPotentialBaht: Number(data.opportunityPotentialBaht ?? 0),
      monthlySeries,
      topRejectCodes,
      createdAtIso,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `sharedSnapshots/${cleanId}`);
  }
}

export function encodeOfflineSnapshotParam(snapshot: SharedTeamSnapshotRecord): string {
  const compact = {
    f: snapshot.facilityLabel,
    h: snapshot.hcode,
    o: snapshot.ownerName,
    m: snapshot.selectedMonthLabel,
    g: snapshot.monthlyGoalBaht,
    c: snapshot.totalClaimAmt,
    p: snapshot.totalPaidAmt,
    d: snapshot.totalDeniedAmt,
    pr: snapshot.payRatePct,
    rr: snapshot.rejectRatePct,
    pq: snapshot.pendingRejectCount,
    rc: snapshot.overdueRecallCount,
    rb: snapshot.recoverableRecallBaht,
    op: snapshot.opportunityPotentialBaht,
    ms: snapshot.monthlySeries.slice(0, 6),
    te: snapshot.topRejectCodes.slice(0, 5),
    t: snapshot.createdAtIso,
  };
  const json = JSON.stringify(compact);
  const utf8Bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < utf8Bytes.length; i += 1) {
    binary += String.fromCharCode(utf8Bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function decodeOfflineSnapshotParam(encoded: string): SharedTeamSnapshotRecord | null {
  try {
    const b64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const binary = atob(b64 + pad);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
    return {
      id: 'offline-link',
      ownerUid: '',
      ownerName: String(parsed.o ?? 'เจ้าหน้าที่หน่วยบริการ'),
      facilityLabel: String(parsed.f ?? 'หน่วยบริการ PP'),
      hcode: String(parsed.h ?? ''),
      selectedMonthLabel: String(parsed.m ?? 'ทุกเดือน'),
      monthlyGoalBaht: Number(parsed.g ?? 0),
      totalClaimAmt: Number(parsed.c ?? 0),
      totalPaidAmt: Number(parsed.p ?? 0),
      totalDeniedAmt: Number(parsed.d ?? 0),
      payRatePct: Number(parsed.pr ?? 0),
      rejectRatePct: Number(parsed.rr ?? 0),
      pendingRejectCount: Number(parsed.pq ?? 0),
      overdueRecallCount: Number(parsed.rc ?? 0),
      recoverableRecallBaht: Number(parsed.rb ?? 0),
      opportunityPotentialBaht: Number(parsed.op ?? 0),
      monthlySeries: Array.isArray(parsed.ms) ? (parsed.ms as SharedSnapshotMonthRow[]) : [],
      topRejectCodes: Array.isArray(parsed.te) ? (parsed.te as SharedSnapshotTopError[]) : [],
      createdAtIso: String(parsed.t ?? new Date().toISOString()),
    };
  } catch {
    return null;
  }
}


