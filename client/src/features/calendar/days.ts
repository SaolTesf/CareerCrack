export const monthOf = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), 1);

export const dayKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

// the whole weeks, Sunday to Saturday, that hold a month, and the moments they start and end
export const weeksOf = (month: Date) => {
  const start = new Date(month);
  start.setDate(month.getDate() - month.getDay());
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const end = new Date(last);
  end.setDate(last.getDate() + (6 - last.getDay()));
  const days = Array.from(
    { length: Math.round((end.getTime() - start.getTime()) / 86400000) + 1 },
    (_, i) =>
      new Date(start.getFullYear(), start.getMonth(), start.getDate() + i),
  );
  const from = new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate(),
  ).toISOString();
  const to = new Date(
    end.getFullYear(),
    end.getMonth(),
    end.getDate(),
    23,
    59,
    59,
    999,
  ).toISOString();
  return { days, from, to };
};
