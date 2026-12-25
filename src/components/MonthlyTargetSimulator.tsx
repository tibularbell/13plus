import { BarChart3, Download, Printer, RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  FacilityProfileId,
  OFFICIAL_CATEGORIES,
  OfficialCategory,
  PP_ACTIVITIES,
} from '../data/ppGuideData';
import { downloadCsv } from '../utils/exportHelpers';

interface MonthlyTargetSimulatorProps {
  facilityProfileId: FacilityProfileId;
  monthlyGoalBaht?: number;
  onChangeMonthlyGoalBaht?: (next: number) => void;
}

function getDefaultVolumes(profileId: FacilityProfileId): Record<string, number> {
  const multiplier = profileId === 'hospital' ? 2.5 : profileId === 'clinic' ? 1.5 : 1;
  const base: Record<string, number> = {
    'anc-first-visit': 25,
    'anc-follow-up': 60,
    'anc-thal-couple': 18,
    'pnc-postpartum': 22,
    'dental-anc-scaling': 15,
    'fit-test-colon': 85,
    'hpv-screening': 45,
    'child-dspm': 40,
    'dental-child-fluoride': 50,
    'fp-implant': 12,
    'vaccine-dt-anc': 35,
    'vaccine-flu-risk': 90,
    'tb-afb-xpert': 14,
    'tb-dot-visit': 10,
    'ncd-elderly-screen': 120,
  };
  const out: Record<string, number> = {};
  for (const act of PP_ACTIVITIES) {
    out[act.id] = Math.round((base[act.id] ?? 10) * multiplier);
  }
  return out;
}

export default function MonthlyTargetSimulator({
  facilityProfileId,
  monthlyGoalBaht: controlledGoal,
  onChangeMonthlyGoalBaht,
}: MonthlyTargetSimulatorProps) {
  const [volumes, setVolumes] = useState<Record<string, number>>(() =>
    getDefaultVolumes(facilityProfileId)
  );
  const [internalGoalBaht, setInternalGoalBaht] = useState<number>(
    facilityProfileId === 'hospital' ? 250000 : facilityProfileId === 'clinic' ? 150000 : 100000
  );
  const monthlyGoalBaht = controlledGoal !== undefined ? controlledGoal : internalGoalBaht;
  function setMonthlyGoalBaht(next: number) {
    if (onChangeMonthlyGoalBaht) {
      onChangeMonthlyGoalBaht(next);
    } else {
      setInternalGoalBaht(next);
    }
  }
  const [categoryFilter, setCategoryFilter] = useState<'ทั้งหมด' | OfficialCategory>('ทั้งหมด');

  const calculation = useMemo(() => {
    let totalMonthlyBaht = 0;
    let totalVisits = 0;
    const byCategory = new Map<OfficialCategory, { visits: number; baht: number }>();

    for (const cat of OFFICIAL_CATEGORIES) {
      byCategory.set(cat, { visits: 0, baht: 0 });
    }

    const rows = PP_ACTIVITIES.map((act) => {
      const count = Math.max(0, Number(volumes[act.id] ?? 0));
      const subtotal = count * act.estimatedRateBaht;
      totalMonthlyBaht += subtotal;
      totalVisits += count;
      const bucket = byCategory.get(act.group);
      if (bucket) {
        bucket.visits += count;
        bucket.baht += subtotal;
      }
      return {
        activity: act,
        count,
        subtotal,
      };
    });

    const categoryBreakdown = Array.from(byCategory.entries())
      .map(([category, stats]) => ({
        category,
        visits: stats.visits,
        baht: stats.baht,
        sharePct: totalMonthlyBaht > 0 ? Math.round((stats.baht / totalMonthlyBaht) * 100) : 0,
      }))
      .sort((a, b) => b.baht - a.baht);

    const goalAchievementPct =
      monthlyGoalBaht > 0 ? Math.round((totalMonthlyBaht / monthlyGoalBaht) * 100) : 0;

    return {
      rows,
      totalMonthlyBaht,
      totalAnnualBaht: totalMonthlyBaht * 12,
      totalVisits,
      categoryBreakdown,
      goalAchievementPct,
    };
  }, [volumes, monthlyGoalBaht]);

  const visibleRows = useMemo(() => {
    if (categoryFilter === 'ทั้งหมด') return calculation.rows;
    return calculation.rows.filter((r) => r.activity.group === categoryFilter);
  }, [calculation.rows, categoryFilter]);

  function handleExportSimulatorCsv() {
    const headers = [
      'รหัส PP',
      'รหัส CSMBS',
      'หมวดบริการ',
      'ชื่อกิจกรรม',
      'อัตราจ่าย (บาท)',
      'เป้าหมาย/เดือน (ราย)',
      'รายได้คาดการณ์/เดือน (บาท)',
      'รายได้คาดการณ์/ปี (บาท)',
    ];
    const rows = calculation.rows.map((r) => [
      r.activity.nhsoCode,
      r.activity.csmbsCode,
      r.activity.group,
      r.activity.name,
      r.activity.estimatedRateBaht,
      r.count,
      r.subtotal,
      r.subtotal * 12,
    ]);
    downloadCsv('pp-monthly-revenue-plan.csv', headers, rows);
  }

  return (
    <div className="space-y-6">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[#06444E] text-white">
          <div className="text-xs text-[#B7DDE3]">รายได้ PP คาดการณ์ / เดือน</div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-1">
            {calculation.totalMonthlyBaht.toLocaleString('th-TH')} ฿
          </div>
          <div className="text-xs text-[#D7ECEF] mt-1 tabular-nums">
            {calculation.goalAchievementPct}% ของเป้ารายเดือน
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#F8FAFB] border border-slate-200">
          <div className="text-xs text-slate-500">รายได้สะสมทั้งปีงบประมาณ (× 12)</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {calculation.totalAnnualBaht.toLocaleString('th-TH')} ฿
          </div>
          <div className="text-xs text-slate-500 mt-1">ประมาณการตาม Fee Schedule 1.8</div>
        </div>

        <div className="p-4 rounded-xl bg-[#F8FAFB] border border-slate-200">
          <div className="text-xs text-slate-500">ปริมาณผลงานบริการรวม</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {calculation.totalVisits.toLocaleString('th-TH')}
          </div>
          <div className="text-xs text-slate-500 mt-1">ครั้ง / เดือน (ครบ 8 หมวด)</div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <label htmlFor="monthly-goal-input" className="block text-xs text-slate-500 mb-1.5">
            เป้าหมายรายได้หน่วยบริการ / เดือน (บาท)
          </label>
          <input
            id="monthly-goal-input"
            type="number"
            min={0}
            step={5000}
            value={monthlyGoalBaht}
            onChange={(e) => setMonthlyGoalBaht(Math.max(0, Number(e.target.value) || 0))}
            className="w-full px-3 py-1.5 text-base font-bold font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
          />
          <div className="w-full h-1.5 rounded bg-slate-100 overflow-hidden mt-2.5">
            <div
              className={`h-full rounded transition-all ${
                calculation.goalAchievementPct >= 100 ? 'bg-emerald-600' : 'bg-[#06444E]'
              }`}
              style={{ width: `${Math.min(100, calculation.goalAchievementPct)}%` }}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive Volume Table */}
        <div className="lg:col-span-8 border border-slate-200 rounded-xl bg-white overflow-hidden">
          <div className="px-5 py-4 bg-[#F8FAFB] border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-slate-900">
                ปรับจำนวนผลงานเป้าหมายรายเดือน
              </span>
              <select
                value={categoryFilter}
                onChange={(e) =>
                  setCategoryFilter(e.target.value as 'ทั้งหมด' | OfficialCategory)
                }
                aria-label="กรองหมวดกิจกรรม"
                className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#06444E]"
              >
                <option value="ทั้งหมด">ทุกหมวด ({PP_ACTIVITIES.length})</option>
                {OFFICIAL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 no-print">
              <button
                type="button"
                onClick={() => setVolumes(getDefaultVolumes(facilityProfileId))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                โหลดค่าแนะนำตามหน่วยบริการ
              </button>
              <button
                type="button"
                onClick={handleExportSimulatorCsv}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                ส่งออก CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                พิมพ์แผน
              </button>
            </div>
          </div>

          <div className="max-h-[480px] overflow-y-auto divide-y divide-slate-100">
            {visibleRows.map(({ activity, count, subtotal }) => (
              <div
                key={activity.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-mono text-[#06444E] font-semibold">
                    {activity.nhsoCode} · {activity.group}
                  </div>
                  <div className="text-sm font-medium text-slate-900 mt-0.5">{activity.name}</div>
                  <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    อัตราอ้างอิง {activity.estimatedRateBaht.toLocaleString('th-TH')} บาท/ครั้ง
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="flex items-center gap-1.5">
                    <label
                      htmlFor={`vol-${activity.id}`}
                      className="text-xs text-slate-500 whitespace-nowrap"
                    >
                      จำนวน/ด.:
                    </label>
                    <input
                      id={`vol-${activity.id}`}
                      type="number"
                      min={0}
                      max={9999}
                      value={count}
                      onChange={(e) =>
                        setVolumes((prev) => ({
                          ...prev,
                          [activity.id]: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className="w-20 px-2.5 py-1.5 text-sm font-mono text-right tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#06444E]"
                    />
                  </div>
                  <div className="w-28 text-right font-mono text-sm font-bold tabular-nums text-slate-900">
                    {subtotal.toLocaleString('th-TH')} ฿
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Category Breakdown */}
        <div className="lg:col-span-4 border border-slate-200 rounded-xl bg-white p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <BarChart3 className="w-4 h-4 text-[#06444E]" aria-hidden="true" />
            <span>สัดส่วนรายได้แยกตาม 8 หมวดบริการ</span>
          </div>
          <div className="space-y-3.5">
            {calculation.categoryBreakdown.map((item) => (
              <div key={item.category} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-800 truncate">{item.category}</span>
                  <span className="font-mono font-semibold tabular-nums text-[#06444E] shrink-0">
                    {item.baht.toLocaleString('th-TH')} ฿ ({item.sharePct}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-[#06444E] rounded transition-all"
                    style={{ width: `${Math.max(item.sharePct, item.baht > 0 ? 4 : 0)}%` }}
                  />
                </div>
                <div className="text-[11px] text-slate-500 tabular-nums">
                  {item.visits.toLocaleString('th-TH')} ครั้ง/เดือน
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
