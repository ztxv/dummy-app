/** Shapes sent between the server and the browser. */

export interface User {
  id: number;
  name: string;
  email: string;
  isAdmin: boolean;
}

export interface Household {
  id: number;
  name: string;
  inviteCode: string;
}

export interface Me {
  user: User;
  household: Household | null;
}

export interface Member {
  id: number;
  name: string;
}

export interface Debt {
  fromUserId: number;
  toUserId: number;
  amountCents: number;
}

export interface Expense {
  id: number;
  description: string;
  amountCents: number;
  paidBy: number;
  createdBy: number;
  createdAt: string;
  shares: { userId: number; shareCents: number }[];
  noteCount: number;
}

export interface Note {
  id: number;
  userId: number;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface ExpenseDetail {
  expense: Expense;
  members: Member[];
  notes: Note[];
}

export interface Payment {
  id: number;
  fromUserId: number;
  toUserId: number;
  amountCents: number;
  createdAt: string;
}

export interface Dashboard {
  members: Member[];
  expenses: Expense[];
  payments: Payment[];
  debts: Debt[];
}

export interface AdminOverview {
  users: (User & { householdName: string | null; createdAt: string })[];
  households: (Household & {
    memberNames: string[];
    expenseCount: number;
    createdAt: string;
  })[];
}
