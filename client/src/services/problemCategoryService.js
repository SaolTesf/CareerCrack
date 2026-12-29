// There is no "list categories" endpoint, and create needs a categoryId,
// so these mirror the seed data in the SQL script. Keep in sync with the DB.
export const CATEGORIES = [
  { id: 1, name: "LEETCODE", label: "LeetCode" },
  { id: 2, name: "BEHAVIORAL", label: "Behavioral" },
  { id: 3, name: "SYSTEM_DESIGN", label: "System Design" },
];
