import { useState, useRef } from 'react';

export default function Gallery({ images }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const statusRef = useRef(null);

  function handleSwitch(index) {
    setActiveIndex(index);
    if (statusRef.current) {
      statusRef.current.textContent = images[index].alt;
    }
  }

  const isSample = images[activeIndex].src.includes('-sample.');

  return (
    <div className="gallery" data-gallery>
      <div className="gallery-picture">
        <img
          key={images[activeIndex].src}
          src={images[activeIndex].src}
          alt={images[activeIndex].alt}
          width={623}
          height={836}
          className={`${isSample ? 'sample ' : ''}gallery-img-anim`.trim()}
          fetchPriority="high"
        />
      </div>
      <div className="gallery-controls" role="group" aria-label="Garment images">
        {images.map((img, i) => (
          <button
            key={img.label}
            type="button"
            aria-pressed={i === activeIndex}
            onClick={() => handleSwitch(i)}
          >
            {img.label}
          </button>
        ))}
      </div>
      <span ref={statusRef} className="sr-only" style={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap' }} aria-live="polite"></span>
    </div>
  );
}
