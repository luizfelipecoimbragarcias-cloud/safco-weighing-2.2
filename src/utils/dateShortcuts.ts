import { KeyboardEvent } from 'react';

export function getRelativeIsoDate(offsetDays: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function applyHiddenDateShortcut(
  event: KeyboardEvent<HTMLInputElement>,
  onUpdateDate: (isoDate: string) => void,
): void {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const key = event.key.toLowerCase();
  if (key === 't') {
    event.preventDefault();
    onUpdateDate(getRelativeIsoDate(0));
  } else if (key === 'y') {
    event.preventDefault();
    onUpdateDate(getRelativeIsoDate(-1));
  }
}
