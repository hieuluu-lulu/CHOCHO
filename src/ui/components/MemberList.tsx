import type { ReactNode } from 'react';
import { seatOf } from '../../data/company';
import type { CompanyMember } from '../../net/CompanyView';

interface MemberListProps {
  readonly label: string;
  readonly className: string;
  readonly members: readonly CompanyMember[];
  /** What is said of each beside their name. */
  readonly note?: (member: CompanyMember) => ReactNode;
  readonly name: (member: CompanyMember) => string;
}

/** Who is in the room, each with a dot in the colour of their shirt. */
export function MemberList({ label, className, members, note, name }: MemberListProps) {
  return (
    <ul className={`members ${className}`} aria-label={label}>
      {members.map((member) => (
        <li key={member.seat} className={member.away ? 'member member--away' : 'member'}>
          <span
            className="member__dot"
            style={{ background: seatOf(member.seat).color }}
            aria-hidden="true"
          />
          <span className="member__name">{name(member)}</span>
          <span className="member__note">{note?.(member)}</span>
        </li>
      ))}
    </ul>
  );
}
