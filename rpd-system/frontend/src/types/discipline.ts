export type Hours = {
  total?: number;
  lectures?: number;
  practice?: number;
  labs?: number;
};

export type Semesters = Record<string, number>;

export type Discipline = {
  index?: string;     // например "Б1.О.01"
  name?: string;
  semester?: string | number;
  hours?: Hours;
  semesters?: Semesters;

  // чтобы не падать, если бэк пришлёт другие поля
  [key: string]: unknown;
};

export type UploadPlanResponse = {
  message?: string;
  filename?: string;
  count?: number;
  disciplines?: Discipline[];
};
