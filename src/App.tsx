import { User, onAuthStateChanged } from 'firebase/auth';
import { BarChart3, Calculator, FileCheck2, MessageSquare, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import ActivitiesCatalog from './components/ActivitiesCatalog';
import CaseStudiesSection from './components/CaseStudiesSection';
import ChatbotDrawer from './components/ChatbotDrawer';
import { appendLocalClaimAuditComment } from './components/ClaimCommentsThread';
import ClaimTrackerSection from './components/ClaimTrackerSection';
import EligibilityCalculatorSection from './components/EligibilityCalculatorSection';
import ErrorLookupSection from './components/ErrorLookupSection';
import HeroSearch, { SearchJumpTarget } from './components/HeroSearch';
import { DEFAULT_HIS_CODE_MAPPINGS } from './components/HisCodeMappingPanel';
import JsonValidatorSection, { validate13PlusPayload } from './components/JsonValidatorSection';
import MonthlyDashboardSection, { DEMO_REP_ROUNDS } from './components/MonthlyDashboardSection';
import {
  DEFAULT_CUSTOM_BUNDLE_RULES,
  scanBatchOpportunities,
} from './components/OpportunityScannerPanel';
import PpRecallSection, { DEMO_PP_RECALLS } from './components/PpRecallSection';
import ReadOnlySnapshotView from './components/ReadOnlySnapshotView';
import { RepReconcileRow } from './components/RepReconcilePanel';
import SchemaReference from './components/SchemaReference';
import TeamSyncModal from './components/TeamSyncModal';
import TopBar from './components/TopBar';
import WorkflowSection from './components/WorkflowSection';
import WorkspaceContextBar, { WorkspaceTabId } from './components/WorkspaceContextBar';
import {
  BATCH_VALIDATION_SAMPLE,
  CASE_STUDIES,
  FACILITY_PROFILES,
  FacilityProfileId,
  JSON_VALIDATOR_PRESETS,
  MANUAL_META,
  PP_ACTIVITIES,
  THIRTEEN_PLUS_DATASETS,
} from './data/ppGuideData';
import { auth, testConnection } from './firebase';
import {
  ApiTransactionLogRecord,
  ClaimAuditRecord,
  ClaimTrackerStatus,
  CustomBundleRuleRecord,
  HisCodeMappingRecord,
  HisMappingCodeType,
  PpRecallRecord,
  RepRoundSummaryRecord,
  SharedTeamSnapshotRecord,
  TeamMemberRecord,
  TeamMemberRole,
  TeamWorkspaceInfo,
  WorkspaceBackupPayload,
  addApiTransactionLogCloud,
  addClaimAuditCloud,
  addClaimCommentCloud,
  createTeamWorkspace,
  decodeOfflineSnapshotParam,
  deleteApiTransactionLogCloud,
  deleteClaimAuditCloud,
  deleteHisCodeMappingCloud,
  deletePpRecallCloud,
  deleteRepRoundSummaryCloud,
  fetchSharedSnapshotCloud,
  joinTeamWorkspace,
  loadTeamMemberCount,
  loadTeamWorkspace,
  loadUserSettingsCloud,
  maskCid,
  removeTeamMemberCloud,
  saveHisCodeMappingCloud,
  savePpRecallCloud,
  saveRepRoundSummaryCloud,
  saveUserSettingsCloud,
  signInWithGoogleTeam,
  signOutTeam,
  subscribeApiLogsRealtime,
  subscribeClaimsRealtime,
  subscribeMappingsRealtime,
  subscribeRecallsRealtime,
  subscribeRepRoundsRealtime,
  subscribeTeamMembersRealtime,
  syncUserProfilePrivate,
  updateClaimAuditCloud,
  updateTeamMemberRoleCloud,
  updateTeamSharedSettings,
} from './services/workspaceSync';
import { downloadJson } from './utils/exportHelpers';
import { computeClaimSla } from './utils/slaHelpers';

const FACILITY_STORAGE_KEY = 'pp13plus_facility_profile_v1';
const PINNED_STORAGE_KEY = 'pp13plus_pinned_activities_v1';
const HCODE_STORAGE_KEY = 'pp13plus_hcode_v1';
const CLAIMS_STORAGE_KEY = 'pp13plus_claim_tracker_v1';
const MAPPINGS_STORAGE_KEY = 'pp13plus_his_mappings_v1';
const REP_ROUNDS_STORAGE_KEY = 'pp13plus_rep_rounds_v1';
const RECALLS_STORAGE_KEY = 'pp13plus_recalls_v1';
const MONTHLY_GOAL_STORAGE_KEY = 'pp13plus_monthly_goal_v1';
const CUSTOM_RULES_STORAGE_KEY = 'pp13plus_custom_bundle_rules_v1';
const API_TX_LOGS_STORAGE_KEY = 'pp13plus_api_tx_logs_v1';
const WORKSPACE_TAB_KEY = 'pp13plus_workspace_tab_v1';

function loadInitialFacility(): FacilityProfileId {
  try {
    const saved = localStorage.getItem(FACILITY_STORAGE_KEY);
    if (FACILITY_PROFILES.some((f) => f.id === saved)) {
      return saved as FacilityProfileId;
    }
  } catch {
    // Ignore storage errors
  }
  return 'rpst';
}

function loadInitialHcode(): string {
  try {
    const saved = localStorage.getItem(HCODE_STORAGE_KEY);
    if (saved && /^\d{4,9}$/.test(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return '11001';
}

function loadInitialPins(): string[] {
  try {
    const raw = localStorage.getItem(PINNED_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((id) => typeof id === 'string');
      }
    }
  } catch {
    // Ignore storage errors
  }
  return FACILITY_PROFILES[0].recommendedActivities;
}

function loadInitialClaims(): ClaimAuditRecord[] {
  try {
    const raw = localStorage.getItem(CLAIMS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed as ClaimAuditRecord[];
      }
    }
  } catch {
    // Ignore storage errors
  }
  return [];
}

function loadInitialMappings(): HisCodeMappingRecord[] {
  try {
    const raw = localStorage.getItem(MAPPINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as HisCodeMappingRecord[];
      }
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_HIS_CODE_MAPPINGS;
}

function loadInitialRepRounds(): RepRoundSummaryRecord[] {
  try {
    const raw = localStorage.getItem(REP_ROUNDS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed as RepRoundSummaryRecord[];
      }
    }
  } catch {
    // Ignore storage errors
  }
  return [];
}

function loadInitialRecalls(): PpRecallRecord[] {
  try {
    const raw = localStorage.getItem(RECALLS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed as PpRecallRecord[];
      }
    }
  } catch {
    // Ignore storage errors
  }
  return [];
}

function loadInitialMonthlyGoal(profileId: FacilityProfileId): number {
  try {
    const raw = localStorage.getItem(MONTHLY_GOAL_STORAGE_KEY);
    if (raw) {
      const num = Number(raw);
      if (Number.isFinite(num) && num >= 0) {
        return num;
      }
    }
  } catch {
    // Ignore storage errors
  }
  return profileId === 'hospital' ? 250000 : profileId === 'clinic' ? 150000 : 100000;
}

function loadInitialCustomBundleRules(): CustomBundleRuleRecord[] {
  try {
    const raw = localStorage.getItem(CUSTOM_RULES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as CustomBundleRuleRecord[];
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_CUSTOM_BUNDLE_RULES;
}

function loadInitialApiTxLogs(): ApiTransactionLogRecord[] {
  try {
    const raw = localStorage.getItem(API_TX_LOGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as ApiTransactionLogRecord[];
    }
  } catch {
    // Ignore storage errors
  }
  return [];
}

function buildRepSkeletonPayload(row: RepReconcileRow, currentHcode: string): string {
  const matchedAct = PP_ACTIVITIES.find((a) => a.nhsoCode === row.activityCode);
  return JSON.stringify(
    {
      personal: {
        HCODE: currentHcode || '11001',
        CID: /^\d{13}$/.test(row.cidRaw) ? row.cidRaw : '1103701984511',
        BIRTH: '1995-05-12',
        SEX: '2',
      },
      opd: {
        SEQ: row.seq || 'REP-SEQ',
        DATE_SERV: /^\d{4}-\d{2}-\d{2}$/.test(row.dateServ) ? row.dateServ : '2026-11-23',
        SERVPLACE: '1',
        MAININSCL: 'UCS',
      },
      diagnosis: [
        {
          DIAGCODE: (row.diagCode || matchedAct?.icd10[0] || 'Z348').replace(/\./g, ''),
          DIAGTYPE: '1',
        },
      ],
      charge_item: [
        {
          ITEM_CODE: row.activityCode || '30011',
          QTY: 1,
          AMOUNT: row.claimAmt || matchedAct?.estimatedRateBaht || 0,
          CODESYS: matchedAct?.codesys || 'NHSO_PP',
        },
      ],
    },
    null,
    2
  );
}

function loadInitialTab(): WorkspaceTabId {
  try {
    const saved = localStorage.getItem(WORKSPACE_TAB_KEY);
    if (
      saved === 'all' ||
      saved === 'frontline' ||
      saved === 'validator' ||
      saved === 'dashboard' ||
      saved === 'developer' ||
      saved === 'cases'
    ) {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'all';
}

function parseClaimMetadata(payloadJson: string): {
  seq: string;
  cidMasked: string;
  dateServ: string;
  activityCode: string;
  diagCode: string;
  estimatedBaht: number;
} {
  try {
    const parsed = JSON.parse(payloadJson) as Record<string, unknown>;
    const personal = (parsed.personal ?? {}) as Record<string, unknown>;
    const opd = (parsed.opd ?? {}) as Record<string, unknown>;
    const diagList = Array.isArray(parsed.diagnosis)
      ? (parsed.diagnosis as Array<Record<string, unknown>>)
      : [];
    const chargeList = Array.isArray(parsed.charge_item)
      ? (parsed.charge_item as Array<Record<string, unknown>>)
      : [];

    let estimatedBaht = 0;
    const itemCodes: string[] = [];
    for (const item of chargeList) {
      const code = String(item.ITEM_CODE ?? '').trim();
      if (code) itemCodes.push(code);
      const amt = Number(item.AMOUNT);
      if (!Number.isNaN(amt) && amt > 0) {
        estimatedBaht += amt;
      } else {
        const matched = PP_ACTIVITIES.find((a) => a.nhsoCode === code);
        if (matched) estimatedBaht += matched.estimatedRateBaht * (Number(item.QTY) || 1);
      }
    }

    return {
      seq: String(opd.SEQ ?? 'NO-SEQ').trim() || 'NO-SEQ',
      cidMasked: maskCid(personal.CID),
      dateServ: String(opd.DATE_SERV ?? '-').trim() || '-',
      activityCode: itemCodes.slice(0, 3).join(',') || '-',
      diagCode: String(diagList[0]?.DIAGCODE ?? '-').trim() || '-',
      estimatedBaht,
    };
  } catch {
    return {
      seq: 'JSON-ERR',
      cidMasked: 'ไม่ระบุ CID',
      dateServ: '-',
      activityCode: '-',
      diagCode: '-',
      estimatedBaht: 0,
    };
  }
}

export default function App() {
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState<WorkspaceTabId>(() =>
    loadInitialTab()
  );
  const [facilityProfileId, setFacilityProfileId] = useState<FacilityProfileId>(() =>
    loadInitialFacility()
  );
  const [hcode, setHcode] = useState<string>(() => loadInitialHcode());
  const [pinnedActivityIds, setPinnedActivityIds] = useState<string[]>(() => loadInitialPins());
  const [localClaims, setLocalClaims] = useState<ClaimAuditRecord[]>(() => loadInitialClaims());
  const [localMappings, setLocalMappings] = useState<HisCodeMappingRecord[]>(() =>
    loadInitialMappings()
  );
  const [localRepRounds, setLocalRepRounds] = useState<RepRoundSummaryRecord[]>(() =>
    loadInitialRepRounds()
  );
  const [localRecalls, setLocalRecalls] = useState<PpRecallRecord[]>(() => loadInitialRecalls());
  const [monthlyGoalBaht, setMonthlyGoalBaht] = useState<number>(() =>
    loadInitialMonthlyGoal(loadInitialFacility())
  );
  const [customBundleRules, setCustomBundleRules] = useState<CustomBundleRuleRecord[]>(() =>
    loadInitialCustomBundleRules()
  );
  const [localApiLogs, setLocalApiLogs] = useState<ApiTransactionLogRecord[]>(() =>
    loadInitialApiTxLogs()
  );
  const [batchJsonText, setBatchJsonText] = useState(() =>
    JSON.stringify(BATCH_VALIDATION_SAMPLE, null, 2)
  );
  const [requestedValidatorMode, setRequestedValidatorMode] = useState<
    'single' | 'quickform' | 'legacy43' | 'batch' | 'opportunity' | null
  >(null);

  const [selectedActivityId, setSelectedActivityId] = useState(PP_ACTIVITIES[0].id);
  const [selectedDatasetId, setSelectedDatasetId] = useState(THIRTEEN_PLUS_DATASETS[0].id);
  const [selectedCaseId, setSelectedCaseId] = useState(CASE_STUDIES[0].id);
  const [validatorJson, setValidatorJson] = useState(
    JSON.stringify(JSON_VALIDATOR_PRESETS.brokenSample, null, 2)
  );

  const [chatOpen, setChatOpen] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const [requestedTrackerTab, setRequestedTrackerTab] = useState<'queue' | 'rep' | null>(null);

  // Read-only shareable team snapshot viewer
  const [sharedSnapshotView, setSharedSnapshotView] = useState<SharedTeamSnapshotRecord | null>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const encoded = params.get('snapshot');
      if (encoded) return decodeOfflineSnapshotParam(encoded);
    } catch {
      // ignore URL parse error
    }
    return null;
  });

  // Firebase Auth & Cloud Team Sync state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [activeTeam, setActiveTeam] = useState<TeamWorkspaceInfo | null>(null);
  const [teamMemberCount, setTeamMemberCount] = useState(0);
  const [teamMembers, setTeamMembers] = useState<TeamMemberRecord[]>([]);
  const [cloudClaims, setCloudClaims] = useState<ClaimAuditRecord[]>([]);
  const [cloudMappings, setCloudMappings] = useState<HisCodeMappingRecord[]>([]);
  const [cloudRepRounds, setCloudRepRounds] = useState<RepRoundSummaryRecord[]>([]);
  const [cloudRecalls, setCloudRecalls] = useState<PpRecallRecord[]>([]);
  const [cloudApiLogs, setCloudApiLogs] = useState<ApiTransactionLogRecord[]>([]);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const cloudHydratedRef = useRef(false);

  // LocalStorage persistence
  useEffect(() => {
    try {
      localStorage.setItem(WORKSPACE_TAB_KEY, activeWorkspaceTab);
    } catch {
      // Ignore storage errors
    }
  }, [activeWorkspaceTab]);

  useEffect(() => {
    try {
      localStorage.setItem(FACILITY_STORAGE_KEY, facilityProfileId);
    } catch {
      // Ignore storage errors
    }
  }, [facilityProfileId]);

  useEffect(() => {
    try {
      localStorage.setItem(HCODE_STORAGE_KEY, hcode);
    } catch {
      // Ignore storage errors
    }
  }, [hcode]);

  useEffect(() => {
    try {
      localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(pinnedActivityIds));
    } catch {
      // Ignore storage errors
    }
  }, [pinnedActivityIds]);

  useEffect(() => {
    try {
      localStorage.setItem(CLAIMS_STORAGE_KEY, JSON.stringify(localClaims));
    } catch {
      // Ignore storage errors
    }
  }, [localClaims]);

  useEffect(() => {
    try {
      localStorage.setItem(MAPPINGS_STORAGE_KEY, JSON.stringify(localMappings));
    } catch {
      // Ignore storage errors
    }
  }, [localMappings]);

  useEffect(() => {
    try {
      localStorage.setItem(REP_ROUNDS_STORAGE_KEY, JSON.stringify(localRepRounds));
    } catch {
      // Ignore storage errors
    }
  }, [localRepRounds]);

  useEffect(() => {
    try {
      localStorage.setItem(RECALLS_STORAGE_KEY, JSON.stringify(localRecalls));
    } catch {
      // Ignore storage errors
    }
  }, [localRecalls]);

  useEffect(() => {
    try {
      localStorage.setItem(MONTHLY_GOAL_STORAGE_KEY, String(monthlyGoalBaht));
    } catch {
      // Ignore storage errors
    }
  }, [monthlyGoalBaht]);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_RULES_STORAGE_KEY, JSON.stringify(customBundleRules));
    } catch {
      // Ignore storage errors
    }
  }, [customBundleRules]);

  useEffect(() => {
    try {
      localStorage.setItem(API_TX_LOGS_STORAGE_KEY, JSON.stringify(localApiLogs));
    } catch {
      // Ignore storage errors
    }
  }, [localApiLogs]);

  // Load Cloud Read-Only Snapshot when ?snapshotId=... is present
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const snapshotId = params.get('snapshotId');
      if (snapshotId) {
        void fetchSharedSnapshotCloud(snapshotId)
          .then((snap) => {
            if (snap) setSharedSnapshotView(snap);
          })
          .catch(() => {
            // ignore missing/invalid snapshot link
          });
      }
    } catch {
      // ignore URL errors
    }
  }, []);

  // Support deep-link ?pp=30011 (by nhsoCode or activity id) to jump directly into the PP activity detail
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const ppQuery = params.get('pp')?.trim();
      if (!ppQuery) return;
      const lower = ppQuery.toLowerCase();
      const matched = PP_ACTIVITIES.find(
        (act) => act.nhsoCode === ppQuery || act.id.toLowerCase() === lower
      );
      if (!matched) return;
      setSelectedActivityId(matched.id);
      setActiveWorkspaceTab((prev) => (prev === 'all' ? 'all' : 'frontline'));
      setTimeout(() => {
        document.getElementById('activities')?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
    } catch {
      // ignore URL errors
    }
  }, []);

  // Verify Firestore connectivity on boot & listen to Firebase Auth
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      cloudHydratedRef.current = false;
      setUser(nextUser);
      setSyncError(null);

      if (!nextUser) {
        setActiveTeam(null);
        setTeamMemberCount(0);
        setTeamMembers([]);
        setCloudClaims([]);
        setCloudMappings([]);
        setCloudRepRounds([]);
        setCloudRecalls([]);
        setCloudApiLogs([]);
        setAuthReady(true);
        return;
      }

      try {
        await syncUserProfilePrivate(nextUser);
        const cloudSettings = await loadUserSettingsCloud(nextUser.uid);

        if (cloudSettings) {
          setFacilityProfileId(cloudSettings.facilityProfileId);
          setHcode(cloudSettings.hcode || '11001');
          if (cloudSettings.pinnedActivityIds.length > 0) {
            setPinnedActivityIds(cloudSettings.pinnedActivityIds);
          }
          if (cloudSettings.activeTeamId) {
            const team = await loadTeamWorkspace(cloudSettings.activeTeamId);
            if (team) {
              setActiveTeam(team);
              setFacilityProfileId(team.facilityProfileId);
              setHcode(team.hcode);
              if (team.pinnedActivityIds.length > 0) {
                setPinnedActivityIds(team.pinnedActivityIds);
              }
              const count = await loadTeamMemberCount(team.teamId);
              setTeamMemberCount(count);
            } else {
              setActiveTeam(null);
            }
          } else {
            setActiveTeam(null);
          }
        } else {
          await saveUserSettingsCloud(nextUser.uid, {
            facilityProfileId,
            hcode,
            pinnedActivityIds,
            activeTeamId: '',
          });
        }
        cloudHydratedRef.current = true;
      } catch (err) {
        setSyncError(
          err instanceof Error ? err.message : 'ไม่สามารถโหลดการตั้งค่า Cloud ได้'
        );
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Subscribe to Claim Audit queue and HIS code mappings in Firestore only when authenticated
  useEffect(() => {
    if (!authReady || !user?.uid) {
      return;
    }
    const unsubClaims = subscribeClaimsRealtime(
      user.uid,
      activeTeam?.teamId || '',
      (items) => {
        setCloudClaims(items);
      },
      (err) => {
        setSyncError(err.message);
      }
    );
    const unsubMappings = subscribeMappingsRealtime(
      user.uid,
      activeTeam?.teamId || '',
      (items) => {
        setCloudMappings(items);
      },
      (err) => {
        setSyncError(err.message);
      }
    );
    const unsubRepRounds = subscribeRepRoundsRealtime(
      user.uid,
      activeTeam?.teamId || '',
      (items) => {
        setCloudRepRounds(items);
      },
      (err) => {
        setSyncError(err.message);
      }
    );
    const unsubRecalls = subscribeRecallsRealtime(
      user.uid,
      activeTeam?.teamId || '',
      (items) => {
        setCloudRecalls(items);
      },
      (err) => {
        setSyncError(err.message);
      }
    );
    const unsubApiLogs = subscribeApiLogsRealtime(
      user.uid,
      activeTeam?.teamId || '',
      (items) => {
        setCloudApiLogs(items);
      },
      (err) => {
        setSyncError(err.message);
      }
    );
    const unsubMembers = activeTeam?.teamId
      ? subscribeTeamMembersRealtime(
          activeTeam.teamId,
          (members) => {
            setTeamMembers(members);
            setTeamMemberCount(members.length);
          },
          () => {
            // Non-fatal if member list cannot be streamed
          }
        )
      : () => {
          setTeamMembers([]);
        };
    return () => {
      unsubClaims();
      unsubMappings();
      unsubRepRounds();
      unsubRecalls();
      unsubApiLogs();
      unsubMembers();
    };
  }, [authReady, user?.uid, activeTeam?.teamId]);

  const currentUserRole: TeamMemberRole | null = useMemo(() => {
    if (!user || !activeTeam) return null;
    if (activeTeam.ownerUid === user.uid) return 'owner';
    const found = teamMembers.find((m) => m.memberUid === user.uid);
    return found?.role ?? 'editor';
  }, [user, activeTeam, teamMembers]);
  const isReadOnlyViewer = Boolean(activeTeam && currentUserRole === 'viewer');

  // Debounced sync back to Cloud when settings change
  useEffect(() => {
    if (!authReady || !user?.uid || !cloudHydratedRef.current) {
      return;
    }
    const timer = setTimeout(() => {
      void saveUserSettingsCloud(user.uid, {
        facilityProfileId,
        hcode,
        pinnedActivityIds,
        activeTeamId: activeTeam?.teamId || '',
      }).catch((err) => {
        setSyncError(err instanceof Error ? err.message : 'ซิงก์การตั้งค่าไม่สำเร็จ');
      });

      if (activeTeam?.teamId && !isReadOnlyViewer) {
        void updateTeamSharedSettings(
          activeTeam.teamId,
          facilityProfileId,
          pinnedActivityIds
        ).catch(() => {
          // Non-fatal if team settings sync skipped
        });
      }
    }, 1200);

    return () => clearTimeout(timer);
  }, [
    authReady,
    user?.uid,
    activeTeam?.teamId,
    facilityProfileId,
    hcode,
    pinnedActivityIds,
    isReadOnlyViewer,
  ]);

  const displayedClaims = user ? cloudClaims : localClaims;
  const displayedMappings = user && cloudMappings.length > 0 ? cloudMappings : localMappings;
  const displayedRepRounds = user ? cloudRepRounds : localRepRounds;
  const displayedRecalls = user ? cloudRecalls : localRecalls;
  const displayedApiLogs = user ? cloudApiLogs : localApiLogs;
  const opportunitySummary = useMemo(
    () => scanBatchOpportunities(batchJsonText, customBundleRules),
    [batchJsonText, customBundleRules]
  );
  const currentFacilityProfile =
    FACILITY_PROFILES.find((f) => f.id === facilityProfileId) || FACILITY_PROFILES[0];
  const pendingRejectCount = displayedClaims.filter((c) => c.status === 'pending_fix').length;
  const urgentSlaCount = useMemo(() => {
    return displayedClaims.filter((c) => {
      const level = computeClaimSla(c).level;
      return level === 'overdue' || level === 'urgent';
    }).length;
  }, [displayedClaims]);
  const todayIsoDate = new Date().toISOString().slice(0, 10);
  const openRecalls = displayedRecalls.filter((r) => r.status !== 'completed');
  const recoverableRecallBaht = openRecalls.reduce((s, r) => s + r.estimatedBaht, 0);
  const overdueRecallCount = openRecalls.filter(
    (r) => r.status === 'overdue' || (r.status === 'upcoming' && r.dueDate < todayIsoDate)
  ).length;

  const syncScopeLabel = activeTeam
    ? `ซิงก์ทีม Cloud: ${activeTeam.name}${isReadOnlyViewer ? ' (ดูอย่างเดียว)' : ''}`
    : user
      ? `ซิงก์บัญชี Cloud: ${user.displayName || user.email}`
      : 'บันทึกเฉพาะเครื่อง (ออฟไลน์)';

  function handleOpenChat(initialPrompt?: string) {
    if (initialPrompt) {
      setPendingPrompt(initialPrompt);
    }
    setChatOpen(true);
  }

  function navigateToSection(sectionId: string, targetTab: WorkspaceTabId) {
    setActiveWorkspaceTab((prev) => (prev === 'all' && targetTab !== 'all' ? 'all' : targetTab));
    if (sectionId === 'top') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setTimeout(() => {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  }

  function handleLoadJsonToValidator(jsonText: string) {
    setValidatorJson(jsonText);
    if (activeWorkspaceTab !== 'all' && activeWorkspaceTab !== 'validator') {
      setActiveWorkspaceTab('validator');
    }
    setTimeout(() => {
      document.getElementById('validator')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  }

  function handleTogglePin(id: string) {
    setPinnedActivityIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id].slice(0, 8)
    );
  }

  function handleSelectTarget(target: SearchJumpTarget) {
    if (target.type === 'activity') {
      setSelectedActivityId(target.id);
      navigateToSection('activities', 'frontline');
    } else if (target.type === 'schema') {
      setSelectedDatasetId(target.id);
      navigateToSection('schema', 'developer');
    } else if (target.type === 'case') {
      setSelectedCaseId(target.id);
      navigateToSection('cases', 'cases');
    } else if (target.type === 'error') {
      navigateToSection('errors', 'validator');
    }
  }

  function handleSaveClaimToTracker(
    payloadJson: string,
    summary: string,
    errorCount: number,
    warningCount: number
  ) {
    if (isReadOnlyViewer) {
      setSyncError('บัญชีของคุณมีสิทธิ์ดูอย่างเดียว (Viewer) ในทีมนี้ ไม่สามารถเพิ่มหรือแก้ไขคิวงานได้');
      return;
    }
    const meta = parseClaimMetadata(payloadJson);
    const status: ClaimTrackerStatus = errorCount > 0 ? 'pending_fix' : 'ready_to_send';

    if (user) {
      void addClaimAuditCloud(user, activeTeam?.teamId || '', {
        seq: meta.seq,
        cidMasked: meta.cidMasked,
        dateServ: meta.dateServ,
        activityCode: meta.activityCode,
        diagCode: meta.diagCode,
        status,
        errorCount,
        warningCount,
        estimatedBaht: meta.estimatedBaht,
        summary: summary.slice(0, 500),
        resolutionNote: '',
        payloadPreview: payloadJson.slice(0, 8000),
        resolvedByName: user.displayName || 'เจ้าหน้าที่',
      }).catch((err) => {
        setSyncError(err instanceof Error ? err.message : 'ไม่สามารถบันทึกลง Cloud ได้');
      });
      return;
    }

    const localRecord: ClaimAuditRecord = {
      id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      seq: meta.seq,
      cidMasked: meta.cidMasked,
      dateServ: meta.dateServ,
      activityCode: meta.activityCode,
      diagCode: meta.diagCode,
      status,
      errorCount,
      warningCount,
      estimatedBaht: meta.estimatedBaht,
      summary: summary.slice(0, 500),
      resolutionNote: '',
      payloadPreview: payloadJson.slice(0, 8000),
      createdByUid: 'local',
      createdByName: 'บันทึกในเครื่อง',
      resolvedByName: 'บันทึกในเครื่อง',
      updatedAtIso: new Date().toISOString(),
    };
    setLocalClaims((prev) => [localRecord, ...prev].slice(0, 50));
  }

  async function handleUpdateClaimStatus(
    claim: ClaimAuditRecord,
    nextStatus: ClaimTrackerStatus,
    resolutionNote: string
  ) {
    if (isReadOnlyViewer) {
      setSyncError('บัญชีของคุณมีสิทธิ์ดูอย่างเดียว (Viewer) ในทีมนี้ ไม่สามารถเปลี่ยนสถานะเคสได้');
      return;
    }
    const recheck = claim.payloadPreview
      ? validate13PlusPayload(claim.payloadPreview)
      : { parsedOk: true, issues: [] };
    const nextErrCount = recheck.parsedOk
      ? recheck.issues.filter((i) => i.severity === 'error').length
      : claim.errorCount;
    const nextWarnCount = recheck.parsedOk
      ? recheck.issues.filter((i) => i.severity === 'warning').length
      : claim.warningCount;

    const auditText = `เปลี่ยนสถานะเป็น "${nextStatus}"${
      resolutionNote ? ` · หมายเหตุ: ${resolutionNote}` : ''
    }`;

    if (user) {
      await updateClaimAuditCloud(user, activeTeam?.teamId || '', claim.id, {
        status: nextStatus,
        resolutionNote,
        errorCount: nextErrCount,
        warningCount: nextWarnCount,
        summary: claim.summary,
        payloadPreview: claim.payloadPreview,
      });
      if (!claim.id.startsWith('local_') && !claim.id.startsWith('rep_')) {
        void addClaimCommentCloud(
          user,
          activeTeam?.teamId || '',
          claim.id,
          'status_change',
          auditText
        ).catch(() => {
          // Non-fatal if audit comment write fails
        });
      }
      return;
    }

    appendLocalClaimAuditComment(claim.id, 'status_change', auditText);
    setLocalClaims((prev) =>
      prev.map((item) =>
        item.id === claim.id
          ? {
              ...item,
              status: nextStatus,
              resolutionNote,
              errorCount: nextErrCount,
              warningCount: nextWarnCount,
              updatedAtIso: new Date().toISOString(),
            }
          : item
      )
    );
  }

  async function handleDeleteClaim(id: string) {
    if (isReadOnlyViewer) {
      setSyncError('บัญชีของคุณมีสิทธิ์ดูอย่างเดียว (Viewer) ในทีมนี้ ไม่สามารถลบเคสได้');
      return;
    }
    if (user) {
      await deleteClaimAuditCloud(user.uid, activeTeam?.teamId || '', id);
      return;
    }
    setLocalClaims((prev) => prev.filter((item) => item.id !== id));
  }

  async function handleQueueRepRows(rows: RepReconcileRow[]): Promise<number> {
    const batch = rows.slice(0, 30);
    let processed = 0;

    for (const row of batch) {
      const repSummary = `[REP ${row.repNo}] ${row.errorCode || row.outcome.toUpperCase()}: ${row.rejectReason} (เบิก ${row.claimAmt} / จ่าย ${row.paidAmt} / ตัด ${row.deniedAmt} ฿)`.slice(
        0,
        500
      );

      if (row.matchedClaim) {
        if (user) {
          await updateClaimAuditCloud(user, activeTeam?.teamId || '', row.matchedClaim.id, {
            status: 'pending_fix',
            resolutionNote: row.matchedClaim.resolutionNote,
            errorCount: Math.max(1, row.matchedClaim.errorCount),
            warningCount: row.matchedClaim.warningCount,
            summary: repSummary,
            payloadPreview: row.matchedClaim.payloadPreview,
            lastActionNote: `เทียบไฟล์ REP อัตโนมัติ (${row.repNo})`,
          });
        } else {
          setLocalClaims((prev) =>
            prev.map((item) =>
              item.id === row.matchedClaim?.id
                ? {
                    ...item,
                    status: 'pending_fix',
                    errorCount: Math.max(1, item.errorCount),
                    summary: repSummary,
                    lastActionNote: `เทียบไฟล์ REP อัตโนมัติ (${row.repNo})`,
                    updatedAtIso: new Date().toISOString(),
                  }
                : item
            )
          );
        }
        processed += 1;
      } else {
        const skeleton = buildRepSkeletonPayload(row, hcode);
        const deniedOrClaimAmt = row.deniedAmt > 0 ? row.deniedAmt : row.claimAmt;
        if (user) {
          await addClaimAuditCloud(user, activeTeam?.teamId || '', {
            seq: row.seq,
            cidMasked: row.cidMasked,
            dateServ: row.dateServ || '-',
            activityCode: row.activityCode || '-',
            diagCode: row.diagCode || '-',
            status: 'pending_fix',
            errorCount: 1,
            warningCount: 0,
            estimatedBaht: deniedOrClaimAmt,
            summary: repSummary,
            resolutionNote: '',
            payloadPreview: skeleton,
            resolvedByName: user.displayName || 'เจ้าหน้าที่',
          });
        } else {
          const newRec: ClaimAuditRecord = {
            id: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            seq: row.seq,
            cidMasked: row.cidMasked,
            dateServ: row.dateServ || '-',
            activityCode: row.activityCode || '-',
            diagCode: row.diagCode || '-',
            status: 'pending_fix',
            errorCount: 1,
            warningCount: 0,
            estimatedBaht: deniedOrClaimAmt,
            summary: repSummary,
            resolutionNote: '',
            payloadPreview: skeleton,
            createdByUid: 'local',
            createdByName: 'นำเข้าจาก REP',
            resolvedByName: 'นำเข้าจาก REP',
            lastActionNote: `ส่งเข้าคิวจาก REP ${row.repNo}`,
            updatedAtIso: new Date().toISOString(),
          };
          setLocalClaims((prev) => [newRec, ...prev].slice(0, 50));
        }
        processed += 1;
      }
    }

    return processed;
  }

  async function handleSaveHisMapping(entry: {
    id?: string;
    hisCode: string;
    codeType: HisMappingCodeType;
    hisName: string;
    standardCode: string;
  }) {
    if (user) {
      await saveHisCodeMappingCloud(user, activeTeam?.teamId || '', entry);
      return;
    }
    const nextRecord: HisCodeMappingRecord = {
      id: entry.id || `local_map_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      hisCode: entry.hisCode.trim(),
      codeType: entry.codeType,
      hisName: entry.hisName.trim(),
      standardCode: entry.standardCode.trim(),
      updatedByUid: 'local',
      updatedByName: 'บันทึกในเครื่อง',
      updatedAtIso: new Date().toISOString(),
    };
    setLocalMappings((prev) => {
      const idx = prev.findIndex(
        (m) =>
          m.id === nextRecord.id ||
          (m.codeType === nextRecord.codeType &&
            m.hisCode.toUpperCase() === nextRecord.hisCode.toUpperCase())
      );
      if (idx >= 0) {
        const clone = [...prev];
        clone[idx] = nextRecord;
        return clone;
      }
      return [nextRecord, ...prev].slice(0, 100);
    });
  }

  async function handleDeleteHisMapping(id: string) {
    if (user && !id.startsWith('default_') && !id.startsWith('local_')) {
      await deleteHisCodeMappingCloud(user.uid, activeTeam?.teamId || '', id);
      return;
    }
    setLocalMappings((prev) => prev.filter((m) => m.id !== id));
  }

  async function handleSaveRepRound(
    entry: Omit<RepRoundSummaryRecord, 'id' | 'savedByUid' | 'savedByName' | 'updatedAtIso'>
  ) {
    if (user) {
      await saveRepRoundSummaryCloud(user, activeTeam?.teamId || '', entry);
      return;
    }
    const newRecord: RepRoundSummaryRecord = {
      id: `local_rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ...entry,
      savedByUid: 'local',
      savedByName: 'บันทึกในเครื่อง',
      updatedAtIso: new Date().toISOString(),
    };
    setLocalRepRounds((prev) => [newRecord, ...prev].slice(0, 60));
  }

  async function handleDeleteRepRound(id: string) {
    if (user && !id.startsWith('local_')) {
      await deleteRepRoundSummaryCloud(user.uid, activeTeam?.teamId || '', id);
      return;
    }
    setLocalRepRounds((prev) => prev.filter((item) => item.id !== id));
  }

  async function handleLoadDemoRepHistory() {
    if (user) {
      for (const item of DEMO_REP_ROUNDS) {
        await saveRepRoundSummaryCloud(user, activeTeam?.teamId || '', item);
      }
      return;
    }
    const nowIso = new Date().toISOString();
    const seeded: RepRoundSummaryRecord[] = DEMO_REP_ROUNDS.map((item, idx) => ({
      id: `local_demo_rep_${item.monthKey}_${idx}`,
      ...item,
      savedByUid: 'local',
      savedByName: 'ตัวอย่าง 3 เดือน',
      updatedAtIso: nowIso,
    }));
    setLocalRepRounds((prev) => {
      const existingMonths = new Set(prev.map((r) => `${r.monthKey}|${r.repNo}`));
      const fresh = seeded.filter((s) => !existingMonths.has(`${s.monthKey}|${s.repNo}`));
      return [...fresh, ...prev].slice(0, 60);
    });
  }

  async function handleSaveRecall(
    entry: Omit<
      PpRecallRecord,
      'id' | 'createdByUid' | 'createdByName' | 'updatedByUid' | 'updatedByName' | 'updatedAtIso'
    > & { id?: string }
  ) {
    if (isReadOnlyViewer) {
      setSyncError('บัญชีของคุณมีสิทธิ์ดูอย่างเดียว (Viewer) ในทีมนี้ ไม่สามารถแก้ไขรายการติดตามนัดได้');
      return;
    }
    if (user) {
      await savePpRecallCloud(user, activeTeam?.teamId || '', entry);
      return;
    }
    const nowIso = new Date().toISOString();
    if (entry.id) {
      setLocalRecalls((prev) =>
        prev.map((item) =>
          item.id === entry.id
            ? {
                ...item,
                ...entry,
                id: item.id,
                updatedAtIso: nowIso,
              }
            : item
        )
      );
      return;
    }
    const newRecord: PpRecallRecord = {
      id: `local_rcl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      patientLabel: entry.patientLabel,
      cidMasked: entry.cidMasked,
      phoneHint: entry.phoneHint,
      category: entry.category,
      activityCode: entry.activityCode,
      dueDate: entry.dueDate,
      status: entry.status,
      estimatedBaht: entry.estimatedBaht,
      note: entry.note,
      createdByUid: 'local',
      createdByName: 'บันทึกในเครื่อง',
      updatedByUid: 'local',
      updatedByName: 'บันทึกในเครื่อง',
      updatedAtIso: nowIso,
    };
    setLocalRecalls((prev) => [newRecord, ...prev].slice(0, 80));
  }

  async function handleDeleteRecall(id: string) {
    if (isReadOnlyViewer) {
      setSyncError('บัญชีของคุณมีสิทธิ์ดูอย่างเดียว (Viewer) ในทีมนี้ ไม่สามารถลบรายการติดตามนัดได้');
      return;
    }
    if (user && !id.startsWith('local_')) {
      await deletePpRecallCloud(user.uid, activeTeam?.teamId || '', id);
      return;
    }
    setLocalRecalls((prev) => prev.filter((item) => item.id !== id));
  }

  async function handleLoadDemoRecalls() {
    if (user) {
      for (const item of DEMO_PP_RECALLS) {
        await savePpRecallCloud(user, activeTeam?.teamId || '', item);
      }
      return;
    }
    const nowIso = new Date().toISOString();
    const seeded: PpRecallRecord[] = DEMO_PP_RECALLS.map((item, idx) => ({
      id: `local_demo_rcl_${idx}_${Date.now().toString(36)}`,
      ...item,
      createdByUid: 'local',
      createdByName: 'ตัวอย่างกลุ่มเป้าหมาย',
      updatedByUid: 'local',
      updatedByName: 'ตัวอย่างกลุ่มเป้าหมาย',
      updatedAtIso: nowIso,
    }));
    setLocalRecalls((prev) => [...seeded, ...prev].slice(0, 80));
  }

  async function handleRecordApiLog(
    entry: Omit<ApiTransactionLogRecord, 'id' | 'actorUid' | 'actorName' | 'createdAtIso'>
  ) {
    if (user) {
      await addApiTransactionLogCloud(user, activeTeam?.teamId || '', entry);
      return;
    }
    const localItem: ApiTransactionLogRecord = {
      ...entry,
      id: `local_tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      actorUid: 'local',
      actorName: 'บันทึกในเครื่อง',
      createdAtIso: new Date().toISOString(),
    };
    setLocalApiLogs((prev) => [localItem, ...prev].slice(0, 40));
  }

  async function handleDeleteApiLog(id: string) {
    if (user && !id.startsWith('local_')) {
      await deleteApiTransactionLogCloud(user.uid, activeTeam?.teamId || '', id);
      return;
    }
    setLocalApiLogs((prev) => prev.filter((item) => item.id !== id));
  }

  async function handleGoogleLogin() {
    setSyncBusy(true);
    setSyncError(null);
    try {
      await signInWithGoogleTeam();
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'เข้าสู่ระบบด้วย Google ไม่สำเร็จ');
    } finally {
      setSyncBusy(false);
    }
  }

  async function handleGoogleLogout() {
    setSyncBusy(true);
    setSyncError(null);
    try {
      await signOutTeam();
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'ออกจากระบบไม่สำเร็จ');
    } finally {
      setSyncBusy(false);
    }
  }

  async function handleCreateTeam(name: string, teamHcode: string) {
    if (!user) return;
    setSyncBusy(true);
    setSyncError(null);
    try {
      const team = await createTeamWorkspace({
        user,
        name,
        hcode: teamHcode,
        facilityProfileId,
        pinnedActivityIds,
      });
      setActiveTeam(team);
      setHcode(team.hcode);
      setTeamMemberCount(1);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'สร้างเวิร์กสเปซทีมไม่สำเร็จ');
    } finally {
      setSyncBusy(false);
    }
  }

  async function handleJoinTeam(teamId: string, inviteCode: string) {
    if (!user) return;
    setSyncBusy(true);
    setSyncError(null);
    try {
      const team = await joinTeamWorkspace({
        user,
        teamId,
        inviteCode,
        fallbackFacilityProfileId: facilityProfileId,
        fallbackHcode: hcode,
        fallbackPinnedIds: pinnedActivityIds,
      });
      setActiveTeam(team);
      setFacilityProfileId(team.facilityProfileId);
      setHcode(team.hcode);
      if (team.pinnedActivityIds.length > 0) {
        setPinnedActivityIds(team.pinnedActivityIds);
      }
      const count = await loadTeamMemberCount(team.teamId);
      setTeamMemberCount(count);
    } catch (err) {
      setSyncError(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถเข้าร่วมทีมได้ กรุณาตรวจสอบ Team ID และ Invite Code'
      );
    } finally {
      setSyncBusy(false);
    }
  }

  async function handleSwitchToPersonal() {
    if (!user) return;
    setSyncBusy(true);
    setSyncError(null);
    try {
      await saveUserSettingsCloud(user.uid, {
        facilityProfileId,
        hcode,
        pinnedActivityIds,
        activeTeamId: '',
      });
      setActiveTeam(null);
      setTeamMemberCount(0);
      setTeamMembers([]);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'สลับกลับโหมดส่วนตัวไม่สำเร็จ');
    } finally {
      setSyncBusy(false);
    }
  }

  async function handleUpdateMemberRole(memberUid: string, nextRole: 'editor' | 'viewer') {
    if (!activeTeam || currentUserRole !== 'owner') return;
    setSyncBusy(true);
    setSyncError(null);
    try {
      await updateTeamMemberRoleCloud(activeTeam.teamId, memberUid, nextRole);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'เปลี่ยนสิทธิ์สมาชิกไม่สำเร็จ');
    } finally {
      setSyncBusy(false);
    }
  }

  async function handleRemoveMember(memberUid: string) {
    if (!activeTeam || currentUserRole !== 'owner') return;
    setSyncBusy(true);
    setSyncError(null);
    try {
      await removeTeamMemberCloud(activeTeam.teamId, memberUid);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'นำสมาชิกออกจากทีมไม่สำเร็จ');
    } finally {
      setSyncBusy(false);
    }
  }

  function handleExportBackup() {
    const payload: WorkspaceBackupPayload = {
      version: '13plus-workspace-v1',
      exportedAt: new Date().toISOString(),
      facilityProfileId,
      hcode,
      pinnedActivityIds,
      localClaims: displayedClaims,
      hisMappings: displayedMappings,
      repRounds: displayedRepRounds,
      recalls: displayedRecalls,
      monthlyGoalBaht,
      customBundleRules,
    };
    downloadJson(`13plus-workspace-${hcode || 'backup'}.json`, payload);
  }

  async function handleImportBackup(payload: WorkspaceBackupPayload) {
    if (FACILITY_PROFILES.some((f) => f.id === payload.facilityProfileId)) {
      setFacilityProfileId(payload.facilityProfileId);
    }
    if (payload.hcode) {
      setHcode(payload.hcode.replace(/\D/g, '').slice(0, 9));
    }
    if (Array.isArray(payload.pinnedActivityIds)) {
      setPinnedActivityIds(payload.pinnedActivityIds.slice(0, 8));
    }
    if (typeof payload.monthlyGoalBaht === 'number' && payload.monthlyGoalBaht >= 0) {
      setMonthlyGoalBaht(payload.monthlyGoalBaht);
    }
    if (Array.isArray(payload.customBundleRules) && payload.customBundleRules.length > 0) {
      setCustomBundleRules(payload.customBundleRules.slice(0, 40));
    }
    if (Array.isArray(payload.hisMappings) && payload.hisMappings.length > 0) {
      if (user) {
        for (const mp of payload.hisMappings.slice(0, 40)) {
          await saveHisCodeMappingCloud(user, activeTeam?.teamId || '', {
            hisCode: mp.hisCode,
            codeType: mp.codeType,
            hisName: mp.hisName,
            standardCode: mp.standardCode,
          });
        }
      } else {
        setLocalMappings(payload.hisMappings.slice(0, 100));
      }
    }
    if (Array.isArray(payload.repRounds) && payload.repRounds.length > 0) {
      if (user) {
        for (const rr of payload.repRounds.slice(0, 30)) {
          await saveRepRoundSummaryCloud(user, activeTeam?.teamId || '', {
            repNo: rr.repNo,
            monthKey: rr.monthKey,
            sourceName: rr.sourceName,
            totalCount: rr.totalCount,
            paidCount: rr.paidCount,
            partialCount: rr.partialCount,
            rejectCount: rr.rejectCount,
            totalClaimAmt: rr.totalClaimAmt,
            totalPaidAmt: rr.totalPaidAmt,
            totalDeniedAmt: rr.totalDeniedAmt,
            topRejectCodes: rr.topRejectCodes,
          });
        }
      } else {
        setLocalRepRounds(payload.repRounds.slice(0, 60));
      }
    }
    if (Array.isArray(payload.recalls) && payload.recalls.length > 0) {
      if (user) {
        for (const rcl of payload.recalls.slice(0, 30)) {
          await savePpRecallCloud(user, activeTeam?.teamId || '', {
            patientLabel: rcl.patientLabel,
            cidMasked: rcl.cidMasked,
            phoneHint: rcl.phoneHint,
            category: rcl.category,
            activityCode: rcl.activityCode,
            dueDate: rcl.dueDate,
            status: rcl.status,
            estimatedBaht: rcl.estimatedBaht,
            note: rcl.note,
          });
        }
      } else {
        setLocalRecalls(payload.recalls.slice(0, 80));
      }
    }
    if (Array.isArray(payload.localClaims)) {
      if (user) {
        for (const clm of payload.localClaims.slice(0, 20)) {
          await addClaimAuditCloud(user, activeTeam?.teamId || '', {
            seq: clm.seq,
            cidMasked: clm.cidMasked,
            dateServ: clm.dateServ,
            activityCode: clm.activityCode,
            diagCode: clm.diagCode,
            status: clm.status,
            errorCount: clm.errorCount,
            warningCount: clm.warningCount,
            estimatedBaht: clm.estimatedBaht,
            summary: clm.summary,
            resolutionNote: clm.resolutionNote,
            payloadPreview: clm.payloadPreview,
            resolvedByName: user.displayName || 'นำเข้าสำรองข้อมูล',
          });
        }
      } else {
        setLocalClaims(payload.localClaims.slice(0, 50));
      }
    }
  }

  const showFrontline = activeWorkspaceTab === 'all' || activeWorkspaceTab === 'frontline';
  const showValidator = activeWorkspaceTab === 'all' || activeWorkspaceTab === 'validator';
  const showDashboard = activeWorkspaceTab === 'all' || activeWorkspaceTab === 'dashboard';
  const showDeveloper = activeWorkspaceTab === 'all' || activeWorkspaceTab === 'developer';
  const showCases = activeWorkspaceTab === 'all' || activeWorkspaceTab === 'cases';

  if (sharedSnapshotView) {
    return (
      <ReadOnlySnapshotView
        snapshot={sharedSnapshotView}
        onExitReadOnly={() => {
          setSharedSnapshotView(null);
          try {
            window.history.replaceState({}, '', window.location.pathname);
          } catch {
            // ignore history error
          }
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFB] text-slate-900 main-app-shell">
      <TopBar
        onOpenChat={handleOpenChat}
        onNavigateSection={navigateToSection}
        overdueRecallCount={overdueRecallCount}
        pendingRejectCount={pendingRejectCount}
        urgentSlaCount={urgentSlaCount}
        missedOpportunityCount={opportunitySummary.totalMissedCount}
        onGoToOpportunityScanner={() => {
          setRequestedValidatorMode('opportunity');
          navigateToSection('validator', 'validator');
        }}
      />

      <main className="flex-1">
        <HeroSearch
          onSelectTarget={handleSelectTarget}
          onAskChatbot={(prompt) => handleOpenChat(prompt)}
          onNavigateSection={navigateToSection}
        />

        <WorkspaceContextBar
          facilityProfileId={facilityProfileId}
          onChangeFacilityProfile={setFacilityProfileId}
          hcode={hcode}
          pinnedActivityIds={pinnedActivityIds}
          onSelectPinnedActivity={(id) => {
            setSelectedActivityId(id);
            navigateToSection('activities', 'frontline');
          }}
          onUnpinActivity={(id) =>
            setPinnedActivityIds((prev) => prev.filter((item) => item !== id))
          }
          onApplyRecommendedPins={(ids) => setPinnedActivityIds(ids)}
          activeWorkspaceTab={activeWorkspaceTab}
          onChangeWorkspaceTab={setActiveWorkspaceTab}
          user={user}
          activeTeam={activeTeam}
          pendingRejectCount={pendingRejectCount}
          onOpenSyncModal={() => setSyncModalOpen(true)}
        />

        {isReadOnlyViewer && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900 no-print">
            <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
              <span>
                โหมดดูอย่างเดียว (Viewer) ในทีม <strong>{activeTeam?.name}</strong> — คุณสามารถตรวจรายงาน แดชบอร์ด และส่งออกไฟล์ได้ แต่ไม่สามารถแก้ไขคิวงานหรือยิง Batch ส่งเคลมจริง
              </span>
              <button
                type="button"
                onClick={() => setSyncModalOpen(true)}
                className="font-semibold underline underline-offset-2 cursor-pointer"
              >
                ดูสิทธิ์สมาชิก
              </button>
            </div>
          </div>
        )}

        {showDashboard && (
          <MonthlyDashboardSection
            claims={displayedClaims}
            repRounds={displayedRepRounds}
            recalls={displayedRecalls}
            isCloudSynced={Boolean(user)}
            syncScopeLabel={syncScopeLabel}
            facilityLabel={activeTeam?.name || currentFacilityProfile.shortLabel}
            hcode={hcode}
            user={user}
            monthlyGoalBaht={monthlyGoalBaht}
            onChangeMonthlyGoalBaht={setMonthlyGoalBaht}
            recoverableRecallBaht={recoverableRecallBaht}
            overdueRecallCount={overdueRecallCount}
            opportunitySummary={opportunitySummary}
            onDeleteRepRound={handleDeleteRepRound}
            onLoadDemoRepHistory={handleLoadDemoRepHistory}
            onGoToRepImporter={() => {
              setRequestedTrackerTab('rep');
              navigateToSection('tracker', 'validator');
            }}
            onGoToQueue={() => {
              setRequestedTrackerTab('queue');
              navigateToSection('tracker', 'validator');
            }}
            onGoToRecall={() => navigateToSection('recall', 'frontline')}
            onGoToOpportunityScanner={() => {
              setRequestedValidatorMode('opportunity');
              navigateToSection('validator', 'validator');
            }}
          />
        )}

        {showFrontline && (
          <>
            <WorkflowSection />

            <ActivitiesCatalog
              selectedId={selectedActivityId}
              onSelectId={setSelectedActivityId}
              onAskChatbot={(prompt) => handleOpenChat(prompt)}
              onValidateJson={handleLoadJsonToValidator}
              pinnedIds={pinnedActivityIds}
              onTogglePin={handleTogglePin}
            />

            <EligibilityCalculatorSection
              onGenerateJsonToValidator={handleLoadJsonToValidator}
              facilityProfileId={facilityProfileId}
              monthlyGoalBaht={monthlyGoalBaht}
              onChangeMonthlyGoalBaht={setMonthlyGoalBaht}
            />

            <PpRecallSection
              recalls={displayedRecalls}
              hcode={hcode}
              facilityLabel={activeTeam?.name || currentFacilityProfile.shortLabel}
              isCloudSynced={Boolean(user)}
              syncScopeLabel={syncScopeLabel}
              onSaveRecall={handleSaveRecall}
              onDeleteRecall={handleDeleteRecall}
              onLoadDemoRecalls={handleLoadDemoRecalls}
              onGenerateJsonToValidator={handleLoadJsonToValidator}
              isReadOnlyViewer={isReadOnlyViewer}
            />
          </>
        )}

        {showValidator && (
          <>
            <JsonValidatorSection
              jsonText={validatorJson}
              onChangeJsonText={setValidatorJson}
              onAskChatbot={(prompt) => handleOpenChat(prompt)}
              onSaveClaimToTracker={handleSaveClaimToTracker}
              historicalClaims={displayedClaims}
              hisMappings={displayedMappings}
              hcode={hcode}
              onSaveHisMapping={handleSaveHisMapping}
              onDeleteHisMapping={handleDeleteHisMapping}
              batchJsonText={batchJsonText}
              onChangeBatchJsonText={setBatchJsonText}
              customBundleRules={customBundleRules}
              onChangeCustomBundleRules={setCustomBundleRules}
              requestedMode={requestedValidatorMode}
              onConsumeRequestedMode={() => setRequestedValidatorMode(null)}
              apiLogs={displayedApiLogs}
              onRecordApiLog={handleRecordApiLog}
              isReadOnlyViewer={isReadOnlyViewer}
            />

            <ClaimTrackerSection
              claims={displayedClaims}
              isCloudSynced={Boolean(user)}
              syncScopeLabel={syncScopeLabel}
              user={user}
              activeTeamId={activeTeam?.teamId || ''}
              onUpdateStatus={handleUpdateClaimStatus}
              onDeleteClaim={handleDeleteClaim}
              onLoadPayloadToValidator={handleLoadJsonToValidator}
              onQueueRepRows={handleQueueRepRows}
              onSaveRepRound={handleSaveRepRound}
              onAskChatbot={(prompt) => handleOpenChat(prompt)}
              requestedTrackerTab={requestedTrackerTab}
              onConsumeRequestedTab={() => setRequestedTrackerTab(null)}
              hcode={hcode}
              facilityLabel={activeTeam?.name || currentFacilityProfile.shortLabel}
              isReadOnlyViewer={isReadOnlyViewer}
            />

            <ErrorLookupSection onAskChatbot={(prompt) => handleOpenChat(prompt)} />
          </>
        )}

        {showDeveloper && (
          <SchemaReference
            selectedDatasetId={selectedDatasetId}
            onSelectDatasetId={setSelectedDatasetId}
            currentJsonText={validatorJson}
            onAskChatbot={(prompt) => handleOpenChat(prompt)}
            hcode={hcode}
            onChangeHcode={setHcode}
            onSaveClaimToTracker={handleSaveClaimToTracker}
            apiLogs={displayedApiLogs}
            onRecordApiLog={handleRecordApiLog}
            onDeleteApiLog={handleDeleteApiLog}
            batchJsonText={batchJsonText}
            onChangeBatchJsonText={setBatchJsonText}
            isReadOnlyViewer={isReadOnlyViewer}
          />
        )}

        {showCases && (
          <CaseStudiesSection
            selectedCaseId={selectedCaseId}
            onSelectCaseId={setSelectedCaseId}
            onAskChatbot={(prompt) => handleOpenChat(prompt)}
            onLoadJsonToValidator={handleLoadJsonToValidator}
          />
        )}
      </main>

      <footer className="bg-white border-t border-slate-200 pt-8 pb-24 md:pb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            <span className="font-semibold text-slate-800">{MANUAL_META.title}</span>
            <span aria-hidden="true" className="mx-2">·</span>
            <span>{MANUAL_META.subtitle}</span>
            <span aria-hidden="true" className="mx-2">·</span>
            <span>{MANUAL_META.standard}</span>
          </div>
          <div className="flex flex-wrap items-center gap-5 no-print">
            <a
              href="#dashboard"
              onClick={(e) => {
                e.preventDefault();
                navigateToSection('dashboard', 'dashboard');
              }}
              className="hover:text-[#06444E]"
            >
              แดชบอร์ดรายเดือน
            </a>
            <a
              href="#workflow"
              onClick={(e) => {
                e.preventDefault();
                navigateToSection('workflow', 'frontline');
              }}
              className="hover:text-[#06444E]"
            >
              ขั้นตอนการเบิก
            </a>
            <a
              href="#activities"
              onClick={(e) => {
                e.preventDefault();
                navigateToSection('activities', 'frontline');
              }}
              className="hover:text-[#06444E]"
            >
              กิจกรรม 8 หมวด
            </a>
            <a
              href="#calculator"
              onClick={(e) => {
                e.preventDefault();
                navigateToSection('calculator', 'frontline');
              }}
              className="hover:text-[#06444E]"
            >
              แนะนำ 1 Visit &amp; คำนวณ
            </a>
            <a
              href="#validator"
              onClick={(e) => {
                e.preventDefault();
                navigateToSection('validator', 'validator');
              }}
              className="hover:text-[#06444E]"
            >
              ตรวจ JSON &amp; คิวงาน
            </a>
            <a
              href="#errors"
              onClick={(e) => {
                e.preventDefault();
                navigateToSection('errors', 'validator');
              }}
              className="hover:text-[#06444E]"
            >
              ตาราง Error
            </a>
            <a
              href="#schema"
              onClick={(e) => {
                e.preventDefault();
                navigateToSection('schema', 'developer');
              }}
              className="hover:text-[#06444E]"
            >
              13Plus &amp; โค้ด API/SQL
            </a>
            <a
              href="#cases"
              onClick={(e) => {
                e.preventDefault();
                navigateToSection('cases', 'cases');
              }}
              className="hover:text-[#06444E]"
            >
              กรณีศึกษา
            </a>
            <button
              type="button"
              onClick={() => handleOpenChat()}
              className="text-[#06444E] font-medium hover:underline cursor-pointer"
            >
              ถามผู้ช่วย 24 ชม.
            </button>
          </div>
        </div>
      </footer>

      {!chatOpen && (
        <button
          type="button"
          onClick={() => handleOpenChat()}
          className="no-print hidden md:inline-flex fixed bottom-5 right-5 z-40 items-center gap-2 px-4 py-3 rounded-xl bg-[#06444E] hover:bg-[#05363E] text-white text-sm font-medium shadow-lg transition-transform hover:scale-[1.02] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#06444E]"
          aria-label="เปิดแชทบอทถามคำถาม 24 ชั่วโมง"
        >
          <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>แชทบอท AI 24 ชม.</span>
        </button>
      )}

      {/* Sticky Mobile Quick-Action Dock */}
      {!chatOpen && (
        <nav
          aria-label="เมนูลัดหน้างานมือถือ"
          className="md:hidden no-print fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-sm border-t border-slate-200 grid grid-cols-5 shadow-[0_-4px_16px_rgba(15,23,42,0.08)]"
        >
          <button
            type="button"
            onClick={() => navigateToSection('top', 'all')}
            className="flex flex-col items-center justify-center py-2 px-1 text-[11px] font-medium text-slate-600 hover:text-[#06444E] cursor-pointer"
          >
            <Search className="w-4 h-4 mb-0.5" aria-hidden="true" />
            <span>ค้นหา</span>
          </button>
          <button
            type="button"
            onClick={() => navigateToSection('calculator', 'frontline')}
            className={`flex flex-col items-center justify-center py-2 px-1 text-[11px] font-medium cursor-pointer ${
              activeWorkspaceTab === 'frontline'
                ? 'text-[#06444E] bg-[#06444E]/5'
                : 'text-slate-600 hover:text-[#06444E]'
            }`}
          >
            <Calculator className="w-4 h-4 mb-0.5" aria-hidden="true" />
            <span>เช็กสิทธิ</span>
          </button>
          <button
            type="button"
            onClick={() => navigateToSection('dashboard', 'dashboard')}
            className={`flex flex-col items-center justify-center py-2 px-1 text-[11px] font-medium cursor-pointer ${
              activeWorkspaceTab === 'dashboard'
                ? 'text-[#06444E] bg-[#06444E]/5'
                : 'text-slate-600 hover:text-[#06444E]'
            }`}
          >
            <BarChart3 className="w-4 h-4 mb-0.5" aria-hidden="true" />
            <span>แดชบอร์ด</span>
          </button>
          <button
            type="button"
            onClick={() => navigateToSection('validator', 'validator')}
            className={`relative flex flex-col items-center justify-center py-2 px-1 text-[11px] font-medium cursor-pointer ${
              activeWorkspaceTab === 'validator'
                ? 'text-[#06444E] bg-[#06444E]/5'
                : 'text-slate-600 hover:text-[#06444E]'
            }`}
          >
            <FileCheck2 className="w-4 h-4 mb-0.5" aria-hidden="true" />
            <span>ตรวจไฟล์</span>
            {pendingRejectCount > 0 && (
              <span className="absolute top-1 right-2.5 px-1 min-w-[16px] h-4 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center">
                {pendingRejectCount > 9 ? '9+' : pendingRejectCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => handleOpenChat()}
            className="flex flex-col items-center justify-center py-2 px-1 text-[11px] font-medium text-[#06444E] bg-[#06444E]/5 hover:bg-[#06444E]/10 cursor-pointer"
          >
            <MessageSquare className="w-4 h-4 mb-0.5" aria-hidden="true" />
            <span>ถาม AI</span>
          </button>
        </nav>
      )}

      <ChatbotDrawer
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        pendingPrompt={pendingPrompt}
        onConsumePendingPrompt={() => setPendingPrompt(null)}
        onLoadJsonToValidator={handleLoadJsonToValidator}
        facilityProfileId={facilityProfileId}
        hisMappings={displayedMappings}
      />

      <TeamSyncModal
        open={syncModalOpen}
        onClose={() => setSyncModalOpen(false)}
        user={user}
        authReady={authReady}
        hcode={hcode}
        onChangeHcode={setHcode}
        activeTeam={activeTeam}
        teamMemberCount={teamMemberCount}
        syncBusy={syncBusy}
        syncError={syncError}
        onGoogleLogin={handleGoogleLogin}
        onGoogleLogout={handleGoogleLogout}
        onCreateTeam={handleCreateTeam}
        onJoinTeam={handleJoinTeam}
        onSwitchToPersonal={handleSwitchToPersonal}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        teamMembers={teamMembers}
        currentUserRole={currentUserRole}
        onUpdateMemberRole={handleUpdateMemberRole}
        onRemoveMember={handleRemoveMember}
      />
    </div>
  );
}
