import React, { useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import { filters, paintFrame } from './videoFilters';

export default function FilterTray({ call, onFilter, onDone }) {
  const thumbs = useRef([]);
  const { localStream, filterId, strength, switchingFilter, filterError } = call;

  // One snapshot of the original camera for all five swatches. Only the
  // selected effect needs to keep rendering frames throughout the call.
  useEffect(() => {
    const source = document.createElement('video');
    source.muted = true;
    source.playsInline = true;
    source.srcObject = localStream;
    source.play().then(() => {
      if (!source.srcObject || !source.videoWidth) return;
      filters.forEach((filter, index) => {
        const ctx = thumbs.current[index]?.getContext('2d');
        if (ctx) paintFrame(ctx, source, filter, 100);
      });
      source.srcObject = null;
    }).catch(() => { source.srcObject = null; });
    return () => { source.srcObject = null; };
  }, [localStream]);

  return <section className="call-filters" aria-label="Bộ lọc camera">
    <div className="call-filter-head">
      {filterId === 'original' ? <span>Người kia sẽ thấy màu bạn chọn</span> : <label>
        Cường độ
        <input type="range" min="0" max="100" value={strength} disabled={switchingFilter}
          onChange={event => onFilter(filterId, Number(event.target.value))} />
        <output>{strength}%</output>
      </label>}
      <button type="button" onClick={onDone}>Xong</button>
    </div>
    <div className="call-swatches" aria-busy={switchingFilter}>
      {filters.map(({ id, name }, index) => <button key={id} type="button" aria-pressed={filterId === id}
        disabled={switchingFilter} onClick={() => onFilter(id)}>
        <canvas width="144" height="104" ref={canvas => { thumbs.current[index] = canvas; }} />
        {filterId === id && <Check size={18} strokeWidth={3} aria-hidden="true" />}
        {name}
      </button>)}
    </div>
    {filterError && <p role="alert">{filterError}</p>}
  </section>;
}
