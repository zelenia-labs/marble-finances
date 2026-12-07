import { Injectable } from '@angular/core';
import { Asset, AssetCategory, CashFlowItem, ForwardAction, MonthRecord } from '../store/finance.store';
import { FULL_MONTH_NAMES, formatFullMonthDate, getMonthIndex } from '../utils/date-format.util';
import { clampFlowAmountToBudget } from './finance-calculator.service';

@Injectable({
  providedIn: 'root',
})
export class FinanceMutationService {
  applyMutation(months: MonthRecord[], idx: number, action: ForwardAction, isCascade = false): void {
    if (action.type === 'flowAmount') {
      const targetIdx = isCascade
        ? months[idx].flow.findIndex((f) => f.id === action.targetId)
        : action.idx;
      const item = targetIdx >= 0 ? months[idx].flow[targetIdx] : undefined;
      if (item) {
        const parsed =
          typeof action.value === 'string' ? parseFloat(action.value) : (action.value as number);
        item.val = clampFlowAmountToBudget(
          months[idx].flow,
          months[idx].netMonthly,
          parsed,
          targetIdx,
        ).clampedVal;
      }
    } else if (action.type === 'flowLabel') {
      const item = isCascade
        ? months[idx].flow.find((f) => f.id === action.targetId)
        : months[idx].flow[action.idx];
      if (item) item.label = action.value as string;
    } else if (action.type === 'assetAmount') {
      const asset = isCascade
        ? months[idx].assetCategories.find((a) => a.id === action.parentId)
        : months[idx].assetCategories[action.idx];
      if (asset) {
        const sub = isCascade
          ? asset.assets.find((s) => s.id === action.targetId)
          : asset.assets[action.subIdx!];
        if (sub)
          sub.val =
            typeof action.value === 'string'
              ? parseFloat(action.value)
              : (action.value as number);
      }
    } else if (action.type === 'categoryLabel') {
      const asset = isCascade
        ? months[idx].assetCategories.find((a) => a.id === action.targetId)
        : months[idx].assetCategories[action.idx];
      if (asset) asset.label = action.value as string;
    } else if (action.type === 'assetLabel') {
      const asset = isCascade
        ? months[idx].assetCategories.find((a) => a.id === action.parentId)
        : months[idx].assetCategories[action.idx];
      if (asset) {
        const sub = isCascade
          ? asset.assets.find((s) => s.id === action.targetId)
          : asset.assets[action.subIdx!];
        if (sub) sub.label = action.value as string;
      }
    } else if (action.type === 'assetNote') {
      const asset = isCascade
        ? months[idx].assetCategories.find((a) => a.id === action.parentId)
        : months[idx].assetCategories[action.idx];
      if (asset) {
        const sub = isCascade
          ? asset.assets.find((s) => s.id === action.targetId)
          : asset.assets[action.subIdx!];
        if (sub) sub.note = action.value as string | null | undefined;
      }
    } else if (action.type === 'addCategory') {
      if (isCascade) {
        months[idx].assetCategories.push(structuredClone(action.value as AssetCategory));
      } else {
        months[idx].assetCategories.push(action.value as AssetCategory);
      }
    } else if (action.type === 'addAsset') {
      const asset = isCascade
        ? months[idx].assetCategories.find((a) => a.id === action.parentId)
        : months[idx].assetCategories[action.idx];
      if (asset) asset.assets.push(structuredClone(action.value as Asset));
    } else if (action.type === 'addFlow') {
      const candidate = structuredClone(action.value as CashFlowItem);
      candidate.val = clampFlowAmountToBudget(
        months[idx].flow,
        months[idx].netMonthly,
        candidate.val,
      ).clampedVal;
      months[idx].flow.push(candidate);
    } else if (action.type === 'deleteCategory') {
      months[idx].assetCategories = months[idx].assetCategories.filter(
        (a) => a.id !== action.targetId,
      );
    } else if (action.type === 'deleteAsset') {
      const asset = isCascade
        ? months[idx].assetCategories.find((a) => a.id === action.parentId)
        : months[idx].assetCategories[action.idx];
      if (asset) asset.assets = asset.assets.filter((s) => s.id !== action.targetId);
    } else if (action.type === 'deleteFlow') {
      months[idx].flow = months[idx].flow.filter((f) => f.id !== action.targetId);
    } else if (action.type === 'overview') {
      months[idx][action.field!] = action.value as string;
    } else if (action.type === 'toggleActionItem') {
      const item = months[idx].actionItems.find((i) => i.id === action.targetId);
      if (item) item.completed = action.value as boolean;
    }
  }

  duplicateMonth(months: MonthRecord[], sourceIdx: number, customDate?: string): MonthRecord[] {
    const sourceMonth = months[sourceIdx];
    let nextDateStr = customDate ? formatFullMonthDate(customDate) : undefined;
    let nextId: string;

    if (!nextDateStr) {
      const lastMonth = months[months.length - 1];
      const dateParts = lastMonth.date.trim().split(' ');
      let yNum = parseInt(dateParts[1], 10);
      let mIdx = getMonthIndex(lastMonth.date);
      if (mIdx === -1) mIdx = 0;
      if (mIdx === 11) {
        mIdx = 0;
        yNum++;
      } else {
        mIdx++;
      }
      nextDateStr = `${FULL_MONTH_NAMES[mIdx]} ${yNum}`;
      nextId = `${FULL_MONTH_NAMES[mIdx]}_${yNum}_${Date.now()}`;
    } else {
      nextId = `${nextDateStr.replace(/\s+/g, '_')}_${Date.now()}`;
    }

    const incompleteActions = sourceMonth.actionItems
      .filter((i) => !i.completed)
      .map((i) => ({ ...i }));

    const newMonth: MonthRecord = {
      id: nextId,
      date: nextDateStr,
      grossAnnual: sourceMonth.grossAnnual,
      netAnnual: sourceMonth.netAnnual,
      netMonthly: sourceMonth.netMonthly,
      actionItems: incompleteActions,
      flow: structuredClone(sourceMonth.flow),
      assetCategories: structuredClone(sourceMonth.assetCategories),
    };

    return [...months, newMonth].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }
}
