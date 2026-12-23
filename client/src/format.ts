import type { Member } from '../../shared/types.js';

export function formatDate(iso: string): string {
  const date = new Date(iso);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: sameYear ? undefined : 'numeric',
  });
}

export const firstName = (name: string) => name.split(/\s+/)[0] ?? name;

/** Names people the way you would say it: yourself as "you", everyone else by first name. */
export function namer(members: Member[], myId: number) {
  return (userId: number): string => {
    if (userId === myId) return 'you';
    const member = members.find((m) => m.id === userId);
    return member ? firstName(member.name) : 'someone';
  };
}

export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
