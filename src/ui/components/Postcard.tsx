import { useCalled } from '../hooks/playerName';
import { fill } from '../strings';
import type { NoticeText } from '../strings/vi';
import { MendedPicture } from './MendedPicture';
import { PostcardPicture } from './PostcardPicture';

interface PostcardProps {
  /** Which it is: the picture goes with that. */
  readonly notice: string;
  readonly copy: NoticeText;
  /** Its heading, as a level that fits where the card is shown. */
  readonly heading: 'h2' | 'h3';
}

/** What ends a part of the story: a picture, a few words, and who sends them. */
export function Postcard({ notice, copy, heading: Heading }: PostcardProps) {
  const name = useCalled();
  return (
    <div className="postcard">
      {notice === 'mended-photo' ? <MendedPicture /> : <PostcardPicture />}
      <div>
        <Heading>{copy.title}</Heading>
        {copy.lines.map((line) => (
          <p key={line}>{fill(line, { name })}</p>
        ))}
        <p className="postcard__signed">{copy.signed}</p>
      </div>
    </div>
  );
}
