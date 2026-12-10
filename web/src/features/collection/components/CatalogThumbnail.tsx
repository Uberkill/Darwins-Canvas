import React, { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { getCollectionBlob, getCollectionThumbnail } from '../collectionDB';

interface Props {
  id: string;
  name: string;
}

export const CatalogThumbnail: React.FC<Props> = ({ id, name }) => {
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let isMounted = true;
    // Entries switch in place in the modal: never show the previous creature.
    setImgSrc(null);
    setFailed(false);

    getCollectionThumbnail(id).then(async (thumb) => {
      if (!isMounted) return;
      if (thumb) {
        setImgSrc(thumb);
        return;
      }
      // Legacy entry saved before thumbnails existed: read the full blob once.
      const blob = await getCollectionBlob(id);
      if (!isMounted) return;
      if (!blob) {
        // A missing blob used to leave the spinner running forever.
        setFailed(true);
        return;
      }

      // Use bakedSprites for decals, fallback to base drawing
      const src = blob.bakedSprites?.IDLE || blob.drawingData;
      setImgSrc(src);
    }).catch(err => {
      console.error('Failed to load thumbnail:', err);
      if (isMounted) setFailed(true);
    });

    return () => { isMounted = false; };
  }, [id]);

  if (failed) {
    return (
      <span className="catalog-thumbnail-loading" title="Preview unavailable">
        <ImageOff size={20} />
      </span>
    );
  }

  if (!imgSrc) {
    return (
      <span className="catalog-thumbnail-loading">
        <span className="spinner" />
      </span>
    );
  }

  return (
    <img 
      src={imgSrc} 
      alt={name} 
      className="catalog-thumbnail-img" 
      style={{ width: '100%', aspectRatio: '1', padding: '15%', objectFit: 'contain', backgroundColor: 'white', borderRadius: '8px', border: '3px solid var(--color-text)', boxSizing: 'border-box' }}
    />
  );
};
