import { MonthRecord, MonthVersion } from '../store/finance.store';

export interface DemoData {
  months: MonthRecord[];
  marbleMultiplier: number;
  snapshots: Record<string, MonthVersion | null>;
  customColors: string[];
}

export const DEMO_DATA: DemoData = {
  months: [
    {
      id: 'october_2026',
      date: 'October 2026',
      grossAnnual: '96',
      netAnnual: '74',
      netMonthly: '6.2',
      actionItems: [
        {
          id: 'todo_oct26_1',
          label: 'Max out 2026 HSA contribution',
          completed: true,
        },
        {
          id: 'todo_oct26_2',
          label: 'Compare auto insurance renewal quotes',
          completed: true,
        },
      ],
      flow: [
        {
          id: 'flow_oct26_1',
          label: 'Mortgage',
          val: 2.15,
          color: 'bg-flowExpense',
          type: 'Housing',
          parentCategory: 'expense',
        },
        {
          id: 'flow_oct26_2',
          label: 'Auto Loan & Insurance',
          val: 0.58,
          color: 'bg-flowExpense',
          type: 'Transport',
          parentCategory: 'expense',
        },
        {
          id: 'flow_oct26_3',
          label: 'Groceries',
          val: 0.72,
          color: 'bg-flowExpense',
          type: 'Food',
          parentCategory: 'expense',
        },
        {
          id: 'flow_oct26_4',
          label: 'Utilities & Internet',
          val: 0.28,
          color: 'bg-flowExpense',
          type: 'Bills',
          parentCategory: 'expense',
        },
        {
          id: 'flow_oct26_5',
          label: 'Dining & Entertainment',
          val: 0.42,
          color: 'bg-flowExpense',
          type: 'Flex',
          parentCategory: 'expense',
        },
        {
          id: 'flow_oct26_6',
          label: 'Paycheck (Net)',
          val: 5.85,
          color: 'bg-assetBlue',
          type: 'Income',
          parentCategory: 'savings',
        },
        {
          id: 'flow_oct26_7',
          label: 'Side Freelance',
          val: 0.45,
          color: 'bg-assetBlue',
          type: 'Income',
          parentCategory: 'savings',
        },
      ],
      assetCategories: [
        {
          id: 'cat_cash_oct26',
          label: 'Cash',
          color: 'bg-assetBlue',
          assets: [
            {
              id: 'asset_oct26_checking',
              label: 'Chase Checking',
              val: 4.2,
            },
            {
              id: 'asset_oct26_hysa',
              label: 'Ally HYSA',
              val: 18.5,
              note: '4.10% APY',
            },
          ],
        },
        {
          id: 'cat_retire_oct26',
          label: 'Retirement',
          color: 'bg-assetGreen',
          assets: [
            {
              id: 'asset_oct26_401k',
              label: 'Employer 401(k)',
              val: 68.4,
              note: 'S&P 500 Index',
            },
            {
              id: 'asset_oct26_roth',
              label: 'Vanguard Roth IRA',
              val: 24.8,
              note: 'VTI / VXUS',
            },
            {
              id: 'asset_oct26_hsa',
              label: 'Fidelity HSA',
              val: 5.4,
              note: 'Health Savings',
            },
          ],
        },
        {
          id: 'cat_stocks_oct26',
          label: 'Brokerage & Stocks',
          color: 'bg-assetCyan',
          assets: [
            {
              id: 'asset_oct26_brokerage',
              label: 'Fidelity Brokerage',
              val: 16.2,
              note: 'VOO ETF',
            },
            {
              id: 'asset_oct26_tech',
              label: 'Individual Stocks',
              val: 7.5,
              note: 'AAPL, MSFT',
            },
          ],
        },
        {
          id: 'cat_property_oct26',
          label: 'Vehicles & Property',
          color: 'bg-assetOrange',
          assets: [
            {
              id: 'asset_oct26_crv',
              label: '2023 Honda CR-V',
              val: 26.5,
              note: 'Est. KBB Value',
            },
            {
              id: 'asset_oct26_corolla',
              label: '2021 Toyota Corolla',
              val: 15.8,
              note: 'Paid off',
            },
            {
              id: 'asset_oct26_home',
              label: 'Home Equity',
              val: 62.0,
              note: 'Zillow Est. - Mortgage',
            },
          ],
        },
      ],
    },
    {
      id: 'november_2026',
      date: 'November 2026',
      grossAnnual: '96',
      netAnnual: '74',
      netMonthly: '6.2',
      actionItems: [
        {
          id: 'todo_nov26_1',
          label: 'Rebalance 401(k) target allocation',
          completed: true,
        },
        {
          id: 'todo_nov26_2',
          label: 'Set holiday gift budget',
          completed: true,
        },
      ],
      flow: [
        {
          id: 'flow_nov26_1',
          label: 'Mortgage',
          val: 2.15,
          color: 'bg-flowExpense',
          type: 'Housing',
          parentCategory: 'expense',
        },
        {
          id: 'flow_nov26_2',
          label: 'Auto Loan & Insurance',
          val: 0.58,
          color: 'bg-flowExpense',
          type: 'Transport',
          parentCategory: 'expense',
        },
        {
          id: 'flow_nov26_3',
          label: 'Groceries',
          val: 0.84,
          color: 'bg-flowExpense',
          type: 'Food',
          parentCategory: 'expense',
        },
        {
          id: 'flow_nov26_4',
          label: 'Utilities & Internet',
          val: 0.31,
          color: 'bg-flowExpense',
          type: 'Bills',
          parentCategory: 'expense',
        },
        {
          id: 'flow_nov26_5',
          label: 'Dining & Holiday Travel',
          val: 0.55,
          color: 'bg-flowExpense',
          type: 'Flex',
          parentCategory: 'expense',
        },
        {
          id: 'flow_nov26_6',
          label: 'Paycheck (Net)',
          val: 5.85,
          color: 'bg-assetBlue',
          type: 'Income',
          parentCategory: 'savings',
        },
        {
          id: 'flow_nov26_7',
          label: 'Side Freelance',
          val: 0.35,
          color: 'bg-assetBlue',
          type: 'Income',
          parentCategory: 'savings',
        },
      ],
      assetCategories: [
        {
          id: 'cat_cash_nov26',
          label: 'Cash',
          color: 'bg-assetBlue',
          assets: [
            {
              id: 'asset_nov26_checking',
              label: 'Chase Checking',
              val: 4.6,
            },
            {
              id: 'asset_nov26_hysa',
              label: 'Ally HYSA',
              val: 19.4,
              note: '4.10% APY',
            },
          ],
        },
        {
          id: 'cat_retire_nov26',
          label: 'Retirement',
          color: 'bg-assetGreen',
          assets: [
            {
              id: 'asset_nov26_401k',
              label: 'Employer 401(k)',
              val: 70.1,
              note: 'S&P 500 Index',
            },
            {
              id: 'asset_nov26_roth',
              label: 'Vanguard Roth IRA',
              val: 25.6,
              note: 'VTI / VXUS',
            },
            {
              id: 'asset_nov26_hsa',
              label: 'Fidelity HSA',
              val: 5.7,
              note: 'Health Savings',
            },
          ],
        },
        {
          id: 'cat_stocks_nov26',
          label: 'Brokerage & Stocks',
          color: 'bg-assetCyan',
          assets: [
            {
              id: 'asset_nov26_brokerage',
              label: 'Fidelity Brokerage',
              val: 16.9,
              note: 'VOO ETF',
            },
            {
              id: 'asset_nov26_tech',
              label: 'Individual Stocks',
              val: 7.8,
              note: 'AAPL, MSFT',
            },
          ],
        },
        {
          id: 'cat_property_nov26',
          label: 'Vehicles & Property',
          color: 'bg-assetOrange',
          assets: [
            {
              id: 'asset_nov26_crv',
              label: '2023 Honda CR-V',
              val: 26.2,
              note: 'Est. KBB Value',
            },
            {
              id: 'asset_nov26_corolla',
              label: '2021 Toyota Corolla',
              val: 15.6,
              note: 'Paid off',
            },
            {
              id: 'asset_nov26_home',
              label: 'Home Equity',
              val: 62.6,
              note: 'Zillow Est. - Mortgage',
            },
          ],
        },
      ],
    },
    {
      id: 'december_2026',
      date: 'December 2026',
      grossAnnual: '96',
      netAnnual: '74',
      netMonthly: '6.2',
      actionItems: [
        {
          id: 'todo_dec26_1',
          label: 'Contribute year-end bonus to Roth IRA',
          completed: false,
        },
        {
          id: 'todo_dec26_2',
          label: 'Review 2027 monthly savings goal',
          completed: false,
        },
      ],
      flow: [
        {
          id: 'flow_dec26_1',
          label: 'Mortgage',
          val: 2.15,
          color: 'bg-flowExpense',
          type: 'Housing',
          parentCategory: 'expense',
        },
        {
          id: 'flow_dec26_2',
          label: 'Auto Loan & Insurance',
          val: 0.58,
          color: 'bg-flowExpense',
          type: 'Transport',
          parentCategory: 'expense',
        },
        {
          id: 'flow_dec26_3',
          label: 'Groceries',
          val: 0.85,
          color: 'bg-flowExpense',
          type: 'Food',
          parentCategory: 'expense',
        },
        {
          id: 'flow_dec26_4',
          label: 'Utilities & Internet',
          val: 0.32,
          color: 'bg-flowExpense',
          type: 'Bills',
          parentCategory: 'expense',
        },
        {
          id: 'flow_dec26_5',
          label: 'Holiday Gifts & Dining',
          val: 0.75,
          color: 'bg-flowExpense',
          type: 'Flex',
          parentCategory: 'expense',
        },
        {
          id: 'flow_dec26_6',
          label: 'Paycheck (Net)',
          val: 5.85,
          color: 'bg-assetBlue',
          type: 'Income',
          parentCategory: 'savings',
        },
        {
          id: 'flow_dec26_7',
          label: 'Year-End Bonus',
          val: 1.2,
          color: 'bg-assetBlue',
          type: 'Income',
          parentCategory: 'savings',
        },
      ],
      assetCategories: [
        {
          id: 'cat_cash_dec26',
          label: 'Cash',
          color: 'bg-assetBlue',
          assets: [
            {
              id: 'asset_dec26_checking',
              label: 'Chase Checking',
              val: 5.1,
            },
            {
              id: 'asset_dec26_hysa',
              label: 'Ally HYSA',
              val: 20.8,
              note: '4.10% APY',
            },
          ],
        },
        {
          id: 'cat_retire_dec26',
          label: 'Retirement',
          color: 'bg-assetGreen',
          assets: [
            {
              id: 'asset_dec26_401k',
              label: 'Employer 401(k)',
              val: 72.3,
              note: 'S&P 500 Index',
            },
            {
              id: 'asset_dec26_roth',
              label: 'Vanguard Roth IRA',
              val: 26.4,
              note: 'VTI / VXUS',
            },
            {
              id: 'asset_dec26_hsa',
              label: 'Fidelity HSA',
              val: 6.0,
              note: 'Health Savings',
            },
          ],
        },
        {
          id: 'cat_stocks_dec26',
          label: 'Brokerage & Stocks',
          color: 'bg-assetCyan',
          assets: [
            {
              id: 'asset_dec26_brokerage',
              label: 'Fidelity Brokerage',
              val: 17.8,
              note: 'VOO ETF',
            },
            {
              id: 'asset_dec26_tech',
              label: 'Individual Stocks',
              val: 8.2,
              note: 'AAPL, MSFT',
            },
          ],
        },
        {
          id: 'cat_property_dec26',
          label: 'Vehicles & Property',
          color: 'bg-assetOrange',
          assets: [
            {
              id: 'asset_dec26_crv',
              label: '2023 Honda CR-V',
              val: 25.9,
              note: 'Est. KBB Value',
            },
            {
              id: 'asset_dec26_corolla',
              label: '2021 Toyota Corolla',
              val: 15.4,
              note: 'Paid off',
            },
            {
              id: 'asset_dec26_home',
              label: 'Home Equity',
              val: 63.2,
              note: 'Zillow Est. - Mortgage',
            },
          ],
        },
      ],
    },
  ],
  marbleMultiplier: 1000,
  snapshots: {},
  customColors: [],
};
