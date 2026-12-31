// records are numbered, so anything else in an address names none of them
export const isRecordId = (value: string) => /^\d+$/.test(value);
