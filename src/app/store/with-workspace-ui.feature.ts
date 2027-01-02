import { patchState, signalStoreFeature, withMethods, withState } from '@ngrx/signals';

export interface WorkspaceUiState {
  isSettingsOpen: boolean;
  isFlowPanelOpen: boolean;
  newAssetColor: string;
  tempCustomColor: string;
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
  isCompareModalOpen: boolean;
  isCompareRibbonVisible: boolean;
  isHistoryOpen: boolean;
  isRevertModalOpen: boolean;
  isUnloadModalOpen: boolean;
  deleteMonthIndex: number | null;
  isImportModalOpen: boolean;
  importModalTab: 'guide' | 'validator';
  importInitialText: string;
  importInitialFileName: string;
  unlockedMonthIds: string[];
  activeChartIndex: number;
}

export const initialWorkspaceUiState: WorkspaceUiState = {
  isSettingsOpen: false,
  isFlowPanelOpen: false,
  newAssetColor: 'bg-asset-blue',
  tempCustomColor: '#82C4C3',
  activeMenuId: null,
  isAddModalOpen: false,
  isDeleteModalOpen: false,
  isTimelineOpen: false,
  isChartsModalOpen: false,
  addModalMode: 'palette',
  addModalType: 'asset',
  activeModalMonthIndex: 0,
  activeTimelineIndex: 0,
  addBreakdownParentIndex: null,
  isCompareModalOpen: false,
  isCompareRibbonVisible: false,
  isHistoryOpen: false,
  isRevertModalOpen: false,
  isUnloadModalOpen: false,
  deleteMonthIndex: null,
  isImportModalOpen: false,
  importModalTab: 'guide',
  importInitialText: '',
  importInitialFileName: '',
  unlockedMonthIds: [],
  activeChartIndex: 0,
};

export function withWorkspaceUi() {
  return signalStoreFeature(
    withState(initialWorkspaceUiState),
    withMethods((store) => ({
      setActiveChartIndex(index: number) {
        patchState(store, { activeChartIndex: index === 1 ? 1 : 0 });
      },
      setSettingsOpen(open: boolean) {
        patchState(store, { isSettingsOpen: open });
      },
      setActiveMenuId(menuId: string | null) {
        patchState(store, { activeMenuId: menuId });
      },
      setActiveTimelineIndex(index: number) {
        patchState(store, { activeTimelineIndex: index });
      },
      setAddModalMode(mode: 'palette' | 'custom') {
        patchState(store, { addModalMode: mode });
      },
      setTempCustomColor(color: string) {
        patchState(store, { tempCustomColor: color });
      },
      closeAddModal() {
        patchState(store, { isAddModalOpen: false, addBreakdownParentIndex: null });
      },
      closeCompareModal() {
        patchState(store, { isCompareModalOpen: false });
      },
      closeImportModal() {
        patchState(store, {
          isImportModalOpen: false,
          importInitialText: '',
          importInitialFileName: '',
        });
      },
    })),
  );
}
