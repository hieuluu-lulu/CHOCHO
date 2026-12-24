import type { NoticeText } from '../strings/vi';
import { PostcardPicture } from './PostcardPicture';

interface PostcardProps {
  readonly copy: NoticeText;
  /** Its heading, as a level that fits where the card is shown. */
  readonly heading: 'h2' | 'h3';
}

/** The postcard that ends the story: a picture, a few words, and who sends them. */
export function Postcard({ copy, heading: Heading }: PostcardProps) {
  return (
    <div className="postcard">
      <PostcardPicture />
      <div>
        <Heading>{copy.title}</Heading>
        {copy.lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
        <p className="postcard__signed">{copy.signed}</p>
      </div>
    </div>
  );
}
