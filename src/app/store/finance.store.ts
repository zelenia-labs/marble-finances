import { computed, effect, inject } from '@angular/core';
import {
  patchState,
  signalStore,
  withComputed,
  withHooks,
  withMethods,
  withState,
} from '@ngrx/signals';
import { FinanceCalculatorService, clampFlowAmountToBudget } from '../services/finance-calculator.service';
import { FinanceMutationService } from '../services/finance-mutation.service';
import { FinancePersistenceService } from '../services/finance-persistence.service';
import { computePortfolioHash } from '../utils/portfolio-hash.util';
import { withWorkspaceUi, WorkspaceUiState } from './with-workspace-ui.feature';

export interface Asset {
  id: string;
  label: string;
  val: number;
  note?: string | null;
}

export interface ActionItem {
  id: string;
  label: string;
  completed: boolean;
}

export interface AssetCategory {
  id: string;
  label: string;
  color: string;
  assets: Asset[];
}

export interface CashFlowItem {
  id: string;
  label: string;
  val: number;
  color: string;
  type: string;
  parentCategory: 'expense' | 'savings';
}

export interface MonthRecord {
  id: string;
  date: string;
  grossAnnual: string;
  netAnnual: string;
  netMonthly: string;
  flow: CashFlowItem[];
  assetCategories: AssetCategory[];
  actionItems: ActionItem[];
}

export interface MonthVersion {
  label: string;
  total: number;
}

export interface ForwardAction {
  type:
  | 'flowAmount'
  | 'flowLabel'
  | 'assetAmount'
  | 'categoryLabel'
  | 'assetLabel'
  | 'assetNote'
  | 'overview'
  | 'addCategory'
  | 'addAsset'
  | 'addFlow'
  | 'deleteCategory'
  | 'deleteAsset'
  | 'deleteFlow'
  | 'toggleActionItem';
  field?: 'grossAnnual' | 'netAnnual' | 'netMonthly' | 'date';
  monthIdx: number;
  idx: number;
  subIdx?: number;
  targetId?: string;
  parentId?: string;
  value: unknown;
  staged?: boolean;
}

export interface ImportedPortfolio {
  months: MonthRecord[];
  marbleMultiplier?: number;
  customColors?: string[];
}

export interface ChangelogEntry {
  id: string;
  label: string;
  details?: string;
  timestamp: number;
  months: MonthRecord[];
  multiplier: number;
  customColors: string[];
}

export interface MarbleFinancesState {
  months: MonthRecord[];
  marbleMultiplier: number;
  isSettingsOpen: boolean;
  isFlowPanelOpen: boolean;
  newAssetColor: string;
  tempCustomColor: string;
  customColors: string[];
  forwardTarget: ForwardAction | null;
  deleteTarget: {
    monthIndex: number;
    type: 'asset' | 'flow';
    index: number;
    subIndex: number | null;
  } | null;
  activeMenuId: string | null;
  isAddModalOpen: boolean;
  isDeleteModalOpen: boolean;
  isTimelineOpen: boolean;
  isChartsModalOpen: boolean;
  addModalMode: 'palette' | 'custom';
  addModalType: 'asset' | 'breakdown' | 'flow-expense' | 'flow-savings';
  activeModalMonthIndex: number;
  activeTimelineIndex: number;
  addBreakdownParentIndex: number | null;
  versionSummaries: Record<string, MonthVersion | null>;
  autoApplyForward: boolean;
  isCompareModalOpen: boolean;
  compareState: { baseMonthId: string; targetMonthId: string } | null;
  isCompareRibbonVisible: boolean;
  assetsGridSize: number;
  flowGridSize: number;
  changelog: ChangelogEntry[];
  isHistoryOpen: boolean;
  revertTarget: ChangelogEntry | null;
  isRevertModalOpen: boolean;
  hasUnsavedChanges: boolean;
  baselineHash: string;
  isUnloadModalOpen: boolean;
  deleteMonthIndex: number | null;
  isInitialLoading: boolean;
  isImportModalOpen: boolean;
  importModalTab: 'guide' | 'validator';
  importInitialText: string;
  importInitialFileName: string;
  unlockedMonthIds: string[];
  activeChartIndex: number;
}

type DomainFinancesState = Omit<MarbleFinancesState, keyof WorkspaceUiState>;

const initialState: DomainFinancesState = {
  months: [],
  marbleMultiplier: 1000,
  customColors: [],
  forwardTarget: null,
  deleteTarget: null,
  versionSummaries: {},
  autoApplyForward: false,
  compareState: null,
  assetsGridSize: 5,
  flowGridSize: 5,
  changelog: [],
  revertTarget: null,
  hasUnsavedChanges: false,
  baselineHash: '',
  isInitialLoading: true,
};

export { formatHumanUSD } from '../utils/financial-format.util';

export function sumAssets(assetCategories: AssetCategory[]): number {
  return assetCategories.reduce((total, a) => total + a.assets.reduce((s, sa) => s + sa.val, 0), 0);
}

export const FinanceStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withWorkspaceUi(),
  // Block 1: Basic State Management & Persistence Helpers
  withMethods((store,
    persistence = inject(FinancePersistenceService)
  ) => ({
    async loadInitialState() {
      const savedState = persistence.loadMainState() as Partial<MarbleFinancesState> | null;
      const changelog = persistence.loadChangelog();
      if (savedState) {
        const months = savedState.months ?? [];
        const marbleMultiplier = savedState.marbleMultiplier ?? 1000;
        const customColors = savedState.customColors ?? [];
        const currentHash = computePortfolioHash(months, marbleMultiplier, customColors);
        const baselineHash = savedState.baselineHash || currentHash;
        patchState(store, {
          ...savedState,
          changelog,
          activeTimelineIndex: Math.max(0, months.length - 1),
          baselineHash,
          hasUnsavedChanges:
            savedState.hasUnsavedChanges ?? (currentHash !== baselineHash || changelog.length > 0),
          isInitialLoading: false,
        });
      } else {
        const { DEMO_DATA } = await import('../data/demo.data');
        if (store.months().length > 0) {
          patchState(store, { isInitialLoading: false });
          return;
        }
        const baselineHash = computePortfolioHash(
          DEMO_DATA.months,
          DEMO_DATA.marbleMultiplier,
          DEMO_DATA.customColors,
        );
        patchState(store, {
          months: DEMO_DATA.months,
          marbleMultiplier: DEMO_DATA.marbleMultiplier,
          customColors: DEMO_DATA.customColors,
          changelog,
          activeTimelineIndex: Math.max(0, DEMO_DATA.months.length - 1),
          baselineHash,
          hasUnsavedChanges: changelog.length > 0,
          isInitialLoading: false,
        });
      }
    },
    unloadData() {
      persistence.unloadData();
      patchState(store, {
        months: [],
        marbleMultiplier: 1000,
        customColors: [],
        changelog: [],
        baselineHash: '',
        hasUnsavedChanges: false,
        isUnloadModalOpen: false,
        deleteMonthIndex: null,
        isInitialLoading: false,
        unlockedMonthIds: [],
      });
    },
    createFreshPortfolio() {
      persistence.unloadData();
      const freshMonth: MonthRecord = {
        id: 'mr_' + Date.now(),
        date: 'January ' + new Date().getFullYear(),
        grossAnnual: '0', netAnnual: '0', netMonthly: '0',
        flow: [], assetCategories: [], actionItems: []
      };
      const months = [freshMonth];
      patchState(store, {
        months,
        marbleMultiplier: 1000,
        customColors: [],
        changelog: [],
        baselineHash: computePortfolioHash(months, 1000, []),
        hasUnsavedChanges: false,
        isUnloadModalOpen: false,
        deleteMonthIndex: null,
        isInitialLoading: false,
        unlockedMonthIds: [],
      });
    },
    exportData() {
      const months = store.months();
      const marbleMultiplier = store.marbleMultiplier();
      const customColors = store.customColors();
      const state = {
        months,
        marbleMultiplier,
        customColors,
      };
      persistence.exportData(state);
      patchState(store, {
        baselineHash: computePortfolioHash(months, marbleMultiplier, customColors),
        hasUnsavedChanges: false,
      });
    },
    async importData(file: File) {
      const data = (await persistence.importData(file)) as ImportedPortfolio | null;
      if (data && data.months) {
        const marbleMultiplier = data.marbleMultiplier || 1000;
        const customColors = data.customColors || [];
        patchState(store, {
          months: data.months,
          marbleMultiplier,
          customColors,
          changelog: [],
          baselineHash: computePortfolioHash(data.months, marbleMultiplier, customColors),
          hasUnsavedChanges: false,
          isUnloadModalOpen: false,
          isInitialLoading: false,
          activeTimelineIndex: Math.max(0, data.months.length - 1),
          unlockedMonthIds: [],
        });
      }
    },
    importValidatedPortfolio(data: ImportedPortfolio) {
      const marbleMultiplier = data.marbleMultiplier || 1000;
      const customColors = data.customColors || [];
      patchState(store, {
        months: data.months,
        marbleMultiplier,
        customColors,
        changelog: [],
        baselineHash: computePortfolioHash(data.months, marbleMultiplier, customColors),
        hasUnsavedChanges: false,
        isUnloadModalOpen: false,
        isImportModalOpen: false,
        isInitialLoading: false,
        importInitialText: '',
        importInitialFileName: '',
        activeTimelineIndex: Math.max(0, data.months.length - 1),
        unlockedMonthIds: [],
      });
    },
    async importFileWithReport(file: File) {
      const { result, rawText } = await persistence.importPortfolioWithReport(file, {
        marbleMultiplier: store.marbleMultiplier(),
      });
      if (result.valid && result.portfolio) {
        const marbleMultiplier = result.portfolio.marbleMultiplier || store.marbleMultiplier();
        const customColors = result.portfolio.customColors || [];
        patchState(store, {
          months: result.portfolio.months,
          marbleMultiplier,
          customColors,
          changelog: [],
          baselineHash: computePortfolioHash(
            result.portfolio.months,
            marbleMultiplier,
            customColors,
          ),
          hasUnsavedChanges: false,
          isUnloadModalOpen: false,
          isImportModalOpen: false,
          isInitialLoading: false,
          importInitialText: '',
          importInitialFileName: '',
          activeTimelineIndex: Math.max(0, result.portfolio.months.length - 1),
          unlockedMonthIds: [],
        });
      } else {
        patchState(store, {
          isImportModalOpen: true,
          importModalTab: 'validator',
          importInitialText: rawText,
          importInitialFileName: file.name,
        });
      }
      return result;
    },
    openImportModal(
      tab: 'guide' | 'validator' = 'guide',
      initialText = '',
      initialFileName = '',
    ) {
      patchState(store, {
        isImportModalOpen: true,
        importModalTab: tab,
        importInitialText: initialText,
        importInitialFileName: initialFileName,
      });
    },
    reconcileUnsavedState() {
      const baseline = store.baselineHash();
      if (!baseline) return;
      const current = computePortfolioHash(
        store.months(),
        store.marbleMultiplier(),
        store.customColors(),
      );
      patchState(store, { hasUnsavedChanges: current !== baseline });
    },
    recordChange(label: string, details?: string) {
      const entry: ChangelogEntry = {
        id: 'cl_' + Date.now() + Math.random().toString(36).substring(2, 9),
        label, details, timestamp: Date.now(),
        months: structuredClone(store.months()),
        multiplier: store.marbleMultiplier(),
        customColors: [...store.customColors()],
      };
      patchState(store, (s) => ({
        changelog: [...s.changelog, entry].slice(-50),
        hasUnsavedChanges: true,
      }));
    },
    undo() {
      const cl = store.changelog();
      if (cl.length < 2) return;
      const prev = cl[cl.length - 2];
      const months = structuredClone(prev.months);
      const customColors = [...prev.customColors];
      const baseline = store.baselineHash();
      const hasUnsavedChanges = baseline
        ? computePortfolioHash(months, prev.multiplier, customColors) !== baseline
        : true;
      patchState(store, {
        months,
        marbleMultiplier: prev.multiplier,
        customColors,
        changelog: cl.slice(0, -1),
        hasUnsavedChanges,
      });
    },
    confirmRevert() {
      const target = store.revertTarget();
      if (!target) return;
      const cl = store.changelog();
      const idx = cl.findIndex((h) => h.id === target.id);
      if (idx === -1) return;
      const months = structuredClone(target.months);
      const customColors = [...target.customColors];
      const baseline = store.baselineHash();
      const hasUnsavedChanges = baseline
        ? computePortfolioHash(months, target.multiplier, customColors) !== baseline
        : true;
      patchState(store, {
        months,
        marbleMultiplier: target.multiplier,
        customColors,
        changelog: cl.slice(0, idx + 1),
        isRevertModalOpen: false,
        revertTarget: null,
        hasUnsavedChanges,
      });
    },
    setAutoApplyForward(val: boolean) { patchState(store, { autoApplyForward: val }); },
    cancelForwardUpdate() { patchState(store, { forwardTarget: null }); }
  })),
  // Block 2: Mutation Methods
  withMethods((store,
    mutation = inject(FinanceMutationService)
  ) => ({
    executeForwardAction(targetAction?: ForwardAction, cascade = false, record = true) {
      const action = targetAction || store.forwardTarget();
      if (!action) return;
      patchState(store, (state) => {
        const months = structuredClone(state.months);
        mutation.applyMutation(months, action.monthIdx, action);
        if (cascade) {
          for (let j = action.monthIdx + 1; j < months.length; j++) {
            mutation.applyMutation(months, j, action, true);
          }
        }
        return { months, forwardTarget: null };
      });
      if (record) {
        const monthDate = store.months()[action.monthIdx]?.date || '';
        const actionLabels: Record<string, string> = {
          flowAmount: 'Updated flow amount', flowLabel: 'Updated flow label',
          assetAmount: 'Updated asset balance', categoryLabel: 'Updated category name',
          assetLabel: 'Updated asset name', assetNote: 'Updated asset note',
          overview: 'Updated overview', addCategory: 'Added category',
          addAsset: 'Added asset', addFlow: 'Added cash flow',
          deleteCategory: 'Deleted category', deleteAsset: 'Deleted asset',
          deleteFlow: 'Deleted cash flow', toggleActionItem: 'Toggled Task',
        };
        const label = actionLabels[action.type] || 'Updated Portfolio';
        store.recordChange(label, `${label} in ${monthDate}`);
        store.reconcileUnsavedState();
      }
    },
  })),
  // Block 3: Forwarding and Higher-level Methods (depends on Block 1 & 2)
  withMethods((store,
    mutation = inject(FinanceMutationService)
  ) => ({
    promptForwardUpdate(action: ForwardAction) {
      const isPrior = action.monthIdx < store.months().length - 1;
      if (isPrior && !store.autoApplyForward()) {
        action.staged = true;
        patchState(store, { forwardTarget: action });
      } else if (isPrior && store.autoApplyForward()) {
        store.executeForwardAction(action, true);
      } else {
        store.executeForwardAction(action, false, true);
      }
    },
    duplicateMonth(sourceIdx: number, customDate?: string) {
      patchState(store, (state) => ({
        months: mutation.duplicateMonth(state.months, sourceIdx, customDate)
      }));
      store.recordChange('Duplicated Month', `Created a copy of ${store.months()[sourceIdx].date}`);
      store.reconcileUnsavedState();
    },
  })),
  // Block 4: Domain Events dependent on Block 3 Mutation Entry point
  withMethods((store) => ({
    toggleActionItem(monthIdx: number, id: string) {
      const item = store.months()[monthIdx].actionItems.find(i => i.id === id);
      if (!item) return;
      store.promptForwardUpdate({ type: 'toggleActionItem', monthIdx, idx: 0, targetId: id, value: !item.completed });
    },
    addNote(monthIdx: number, catIdx: number, assetIdx: number) {
      const asset = store.months()[monthIdx]?.assetCategories[catIdx]?.assets[assetIdx];
      if (!asset) return;
      patchState(store, (s) => {
        const months = structuredClone(s.months);
        const target = months[monthIdx]?.assetCategories[catIdx]?.assets[assetIdx];
        if (target && (target.note === null || target.note === undefined)) {
          target.note = '';
        }
        return { months };
      });
    },
  })),
  // Block 5: Action Item & Assets manipulation
  withMethods((store) => ({
    addActionItem(monthIdx: number) {
      patchState(store, (s) => {
        const months = structuredClone(s.months);
        months[monthIdx].actionItems.push({ id: 'todo_' + Date.now(), label: '', completed: false });
        return { months };
      });
      store.recordChange('Added Checklist Item');
      store.reconcileUnsavedState();
    },
    updateActionItem(monthIdx: number, id: string, label: string) {
      patchState(store, (s) => {
        const months = structuredClone(s.months);
        const item = months[monthIdx].actionItems.find((i) => i.id === id);
        if (item) item.label = label;
        const baseline = s.baselineHash;
        const hasUnsavedChanges = baseline
          ? computePortfolioHash(months, s.marbleMultiplier, s.customColors) !== baseline
          : true;
        return { months, hasUnsavedChanges };
      });
    },
    deleteActionItem(monthIdx: number, id: string) {
      patchState(store, (s) => {
        const months = structuredClone(s.months);
        months[monthIdx].actionItems = months[monthIdx].actionItems.filter((i) => i.id !== id);
        return { months };
      });
      store.recordChange('Deleted Checklist Item');
      store.reconcileUnsavedState();
    },
    reorderAssets(monthIdx: number, fromIdx: number, toIdx: number) {
      patchState(store, (s) => {
        const months = structuredClone(s.months);
        const [moved] = months[monthIdx].assetCategories.splice(fromIdx, 1);
        months[monthIdx].assetCategories.splice(toIdx, 0, moved);
        return { months };
      });
      store.recordChange('Reordered Categories');
      store.reconcileUnsavedState();
    },
    moveSubAsset(monthIdx: number, fromCatIdx: number, fromSubIdx: number, toCatIdx: number, toSubIdx: number) {
      patchState(store, (s) => {
        const months = structuredClone(s.months);
        const [moved] = months[monthIdx].assetCategories[fromCatIdx].assets.splice(fromSubIdx, 1);
        months[monthIdx].assetCategories[toCatIdx].assets.splice(toSubIdx, 0, moved);
        return { months };
      });
      store.recordChange('Moved Asset');
      store.reconcileUnsavedState();
    },
  })),
  // Block 6: UI State & Modals
  withMethods((store) => ({
    setMarbleMultiplier(val: number) {
      patchState(store, (s) => {
        const baseline = s.baselineHash;
        const hasUnsavedChanges = baseline
          ? computePortfolioHash(s.months, val, s.customColors) !== baseline
          : true;
        return { marbleMultiplier: val, hasUnsavedChanges };
      });
    },
    setAssetsGridSize(val: number) { patchState(store, { assetsGridSize: val }); },
    setFlowGridSize(val: number) { patchState(store, { flowGridSize: val }); },
    toggleFlowPanel() { patchState(store, (s) => ({ isFlowPanelOpen: !s.isFlowPanelOpen })); },
    toggleCharts(isOpen?: boolean) {
      patchState(store, (s) => ({
        isChartsModalOpen: isOpen !== undefined ? isOpen : !s.isChartsModalOpen,
        activeChartIndex: 0,
      }));
    },
    toggleHistory() { patchState(store, (s) => ({ isHistoryOpen: !s.isHistoryOpen })); },
    toggleTimeline() { patchState(store, (s) => ({ isTimelineOpen: !s.isTimelineOpen })); },
    closeRevertModal() { patchState(store, { isRevertModalOpen: false, revertTarget: null }); },
    promptRevert(item: ChangelogEntry) {
      patchState(store, { revertTarget: item, isRevertModalOpen: true, isHistoryOpen: false });
    },
    promptUnload() {
      if (store.hasUnsavedChanges()) {
        patchState(store, { isUnloadModalOpen: true });
      } else {
        store.unloadData();
      }
    },
    closeUnloadModal() { patchState(store, { isUnloadModalOpen: false }); },
    confirmUnload(downloadBackup: boolean) {
      if (downloadBackup) {
        store.exportData();
      }
      store.unloadData();
    },
    setNewAssetColor(color: string) { patchState(store, { newAssetColor: color }); },
    confirmPaletteColor(color: string) { patchState(store, { newAssetColor: color }); },
    selectColorRef(color: string) { patchState(store, { newAssetColor: color, addModalMode: 'palette' as const }); },
    confirmCustomColor() {
      const color = store.tempCustomColor();
      patchState(store, (s) => {
        const customColors = [...s.customColors, color];
        const baseline = s.baselineHash;
        const hasUnsavedChanges = baseline
          ? computePortfolioHash(s.months, s.marbleMultiplier, customColors) !== baseline
          : true;
        return {
          customColors,
          newAssetColor: color,
          addModalMode: 'palette' as const,
          hasUnsavedChanges,
        };
      });
    },
    openAddModal(monthIdx: number, type: 'asset' | 'flow-expense' | 'flow-savings' | 'breakdown' = 'asset', parentIdx: number | null = null) {
      patchState(store, { isAddModalOpen: true, addModalType: type, activeModalMonthIndex: monthIdx, addBreakdownParentIndex: parentIdx });
    },
    openAddFlowModal(monthIndex: number, type: 'expense' | 'savings') {
      const modalType = type === 'expense' ? 'flow-expense' : 'flow-savings';
      patchState(store, { isAddModalOpen: true, addModalType: modalType, activeModalMonthIndex: monthIndex });
    },
    openAddBreakdownModal(monthIndex: number, categoryIndex: number) {
      patchState(store, { isAddModalOpen: true, addModalType: 'breakdown', activeModalMonthIndex: monthIndex, addBreakdownParentIndex: categoryIndex });
    },
    openDeleteModal(monthIndex: number, type: 'asset' | 'flow', index: number, subIndex: number | null = null) {
      patchState(store, { isDeleteModalOpen: true, deleteTarget: { monthIndex, type, index, subIndex } });
    },
    promptDelete(monthIndex: number, type: 'asset' | 'flow', index: number, subIndex: number | null = null) {
      patchState(store, { isDeleteModalOpen: true, deleteTarget: { monthIndex, type, index, subIndex } });
    },
    closeDeleteModal() { patchState(store, { isDeleteModalOpen: false, deleteTarget: null }); },
  })),
  // Block 7: Confirmation & Comparison actions (Depends on Block 3 Mutation Entry point)
  withMethods((store) => ({
    confirmDelete() {
      const target = store.deleteTarget();
      if (!target) return;
      const type = target.type === 'asset' ? (target.subIndex === null ? 'deleteCategory' : 'deleteAsset') : 'deleteFlow';
      const month = store.months()[target.monthIndex];
      const targetId = target.type === 'asset'
        ? (target.subIndex === null ? month.assetCategories[target.index].id : month.assetCategories[target.index].assets[target.subIndex!].id)
        : month.flow[target.index].id;
      const parentId = target.subIndex !== null ? month.assetCategories[target.index].id : undefined;
      store.promptForwardUpdate({ type: type as ForwardAction['type'], monthIdx: target.monthIndex, idx: target.index, subIdx: target.subIndex as number, targetId, parentId, value: null });
      patchState(store, { isDeleteModalOpen: false, deleteTarget: null });
    },
    executeDelete() {
      this.confirmDelete();
    },
    confirmAddAsset(label: string, val: number) {
      const monthIdx = store.activeModalMonthIndex();
      const parentIdx = store.addBreakdownParentIndex();
      const uniqueSuffix = Date.now() + Math.random().toString(36).substring(2, 6);
      if (parentIdx === null) {
        const color = store.addModalMode() === 'custom' ? store.tempCustomColor() : store.newAssetColor();
        const initialAsset: Asset = {
          id: 'asset_' + uniqueSuffix,
          label: 'Main',
          val
        };
        store.promptForwardUpdate({ 
          type: 'addCategory', 
          monthIdx, 
          idx: 0, 
          value: { id: 'cat_' + uniqueSuffix, label, color, assets: [initialAsset] } 
        });
      } else {
        const parentId = store.months()[monthIdx].assetCategories[parentIdx].id;
        store.promptForwardUpdate({ 
          type: 'addAsset', 
          monthIdx, 
          idx: parentIdx, 
          parentId, 
          value: { id: 'asset_' + uniqueSuffix, label, val } 
        });
      }
      store.closeAddModal();
    },
    confirmAddFlow(label: string, val: number, type: string, parentCategory: 'expense' | 'savings') {
      const monthIdx = store.activeModalMonthIndex();
      const month = store.months()[monthIdx];
      const clampedVal = month
        ? clampFlowAmountToBudget(month.flow, month.netMonthly, val).clampedVal
        : val;
      const uniqueSuffix = Date.now() + Math.random().toString(36).substring(2, 6);
      store.promptForwardUpdate({
        type: 'addFlow',
        monthIdx,
        idx: 0,
        value: {
          id: 'flow_' + uniqueSuffix,
          label,
          val: clampedVal,
          type,
          parentCategory,
          color: parentCategory === 'expense' ? 'orange' : 'blue'
        },
      });
      store.closeAddModal();
    },
    startComparison(baseMonthId: string, targetMonthId: string) {
      patchState(store, { compareState: { baseMonthId, targetMonthId }, isCompareModalOpen: false, isCompareRibbonVisible: false });
    },
    clearComparison() { patchState(store, { compareState: null, isCompareRibbonVisible: false }); },
    setCompareRibbonVisible(visible: boolean) { patchState(store, { isCompareRibbonVisible: visible }); },
    openCompareModal() { patchState(store, { isCompareModalOpen: true }); },
    promptDeleteMonth(monthIndex: number) {
      patchState(store, { deleteMonthIndex: monthIndex });
    },
    closeDeleteMonthModal() {
      patchState(store, { deleteMonthIndex: null });
    },
    confirmDeleteMonth() {
      const idx = store.deleteMonthIndex();
      if (idx === null) return;
      const currentMonths = store.months();
      const removed = currentMonths[idx];
      if (!removed) {
        patchState(store, { deleteMonthIndex: null });
        return;
      }

      const nextMonths = currentMonths.filter((_, i) => i !== idx);
      const compare = store.compareState();
      const clearCompare =
        compare !== null &&
        (compare.baseMonthId === removed.id || compare.targetMonthId === removed.id);

      const nextActiveIdx =
        nextMonths.length === 0
          ? 0
          : Math.min(Math.max(0, store.activeTimelineIndex()), nextMonths.length - 1);

      patchState(store, {
        months: nextMonths,
        activeTimelineIndex: nextActiveIdx,
        deleteMonthIndex: null,
        compareState: clearCompare ? null : compare,
        isCompareRibbonVisible: clearCompare ? false : store.isCompareRibbonVisible(),
        unlockedMonthIds: store.unlockedMonthIds().filter((id) => id !== removed.id),
      });
      store.recordChange('Deleted Month', `Removed ${removed.date}`);
      store.reconcileUnsavedState();
    },
    isPastMonth(monthIndex: number): boolean {
      return monthIndex >= 0 && monthIndex < store.months().length - 1;
    },
    isMonthLocked(monthIndex: number): boolean {
      const months = store.months();
      if (monthIndex < 0 || monthIndex >= months.length - 1) {
        return false;
      }
      const month = months[monthIndex];
      return month ? !store.unlockedMonthIds().includes(month.id) : false;
    },
    toggleMonthLock(monthIndex: number) {
      const months = store.months();
      if (monthIndex < 0 || monthIndex >= months.length - 1) {
        return;
      }
      const month = months[monthIndex];
      if (!month) return;
      const currentUnlocked = store.unlockedMonthIds();
      const isCurrentlyUnlocked = currentUnlocked.includes(month.id);
      patchState(store, {
        unlockedMonthIds: isCurrentlyUnlocked
          ? currentUnlocked.filter((id) => id !== month.id)
          : [...currentUnlocked, month.id],
        ...(isCurrentlyUnlocked ? { activeMenuId: null } : {}),
      });
    },
  })),
  withComputed((store, calculator = inject(FinanceCalculatorService)) => ({
    monthsByYear: computed(() => calculator.groupMonthsByYear(store.months())),
    monthStats: computed(() => calculator.calculateMonthStats(store.months())),
    chartData: computed(() => calculator.formatChartData(store.months())),
    changelogInverse: computed(() => [...store.changelog()].reverse()),
  })),
  withHooks((store, persistence = inject(FinancePersistenceService)) => {
    let persistTimer: ReturnType<typeof setTimeout> | null = null;
    let pendingState: Record<string, unknown> | null = null;

    const flushPendingState = () => {
      if (persistTimer !== null) {
        clearTimeout(persistTimer);
        persistTimer = null;
      }
      if (pendingState !== null) {
        const toSave = pendingState;
        pendingState = null;
        persistence.saveMainState(toSave);
      }
    };

    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        flushPendingState();
      }
    };

    return {
      onInit() {
        if (typeof window !== 'undefined') {
          window.addEventListener('pagehide', flushPendingState);
          document.addEventListener('visibilitychange', handleVisibilityChange);
        }
        void store.loadInitialState();
        effect(() => {
          if (store.isInitialLoading()) return;
          pendingState = {
            months: persistence.sanitizeMonths(store.months()),
            marbleMultiplier: store.marbleMultiplier(),
            assetsGridSize: store.assetsGridSize(),
            flowGridSize: store.flowGridSize(),
            customColors: store.customColors(),
            hasUnsavedChanges: store.hasUnsavedChanges(),
            baselineHash: store.baselineHash(),
          };
          if (persistTimer !== null) {
            clearTimeout(persistTimer);
          }
          persistTimer = setTimeout(() => {
            flushPendingState();
          }, 250);
        });
        effect(() => {
          if (store.isInitialLoading()) return;
          persistence.saveChangelog(store.changelog());
        });
      },
      onDestroy() {
        flushPendingState();
        if (typeof window !== 'undefined') {
          window.removeEventListener('pagehide', flushPendingState);
          document.removeEventListener('visibilitychange', handleVisibilityChange);
        }
      },
    };
  })
);
