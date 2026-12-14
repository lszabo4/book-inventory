import { useEffect, useState } from 'react';

interface BookCoverThumbProps {
  coverUrl?: string;
  title?: string;
  onPreview?: (coverUrl: string) => void;
}

export function BookCoverThumb({ coverUrl, title, onPreview }: BookCoverThumbProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [coverUrl]);

  if (coverUrl && !failed) {
    const img = (
      <img
        src={coverUrl}
        alt=""
        className="book-card-thumb"
        loading="lazy"
        onError={() => setFailed(true)}
      />
    );

    if (onPreview) {
      return (
        <button
          type="button"
          className="book-card-thumb-btn"
          aria-label={`${title ? `${title} – ` : ''}borítókép nagyítása`}
          onClick={(e) => {
            e.stopPropagation();
            onPreview(coverUrl);
          }}
        >
          {img}
        </button>
      );
    }

    return img;
  }

  return (
    <div className="book-card-thumb book-card-thumb-placeholder" aria-hidden="true">
      <svg
        viewBox="0 0 24 24"
        width="18"
        height="18"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M2 6.5A2.5 2.5 0 0 1 4.5 4H10a2 2 0 0 1 2 2v13a1.5 1.5 0 0 0-1.5-1.5H4.5A2.5 2.5 0 0 0 2 20V6.5z" />
        <path d="M22 6.5A2.5 2.5 0 0 0 19.5 4H14a2 2 0 0 0-2 2v13a1.5 1.5 0 0 1 1.5-1.5h6A2.5 2.5 0 0 1 22 20V6.5z" />
      </svg>
    </div>
  );
}
