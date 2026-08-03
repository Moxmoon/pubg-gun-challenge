export type ChallengeGun = {
  id: string;
  name: string;
  category: string;
};

export type ChallengeRecord = {
  id: string;
  date: string;
  guns: ChallengeGun[];
  at: string;
  /** null = 未标记，true = 成功，false = 失败 */
  success: boolean | null;
};

export type UserPublic = {
  id: string;
  username: string;
  remaining: string[];
  history: ChallengeRecord[];
};

export type UserRecord = UserPublic & {
  passwordHash: string;
  passwordSalt: string;
  createdAt: string;
};

export type SessionPayload = {
  userId: string;
  username: string;
  exp: number;
};
