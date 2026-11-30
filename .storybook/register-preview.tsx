import { type ChangeEvent, Fragment, type ReactNode, useLayoutEffect, useRef, useState } from 'react';

export type Register = 'grafito' | 'pulso';
const attribute = 'data-eg-register';

/** One private switch per Foundations document, never a production runtime API. */
export function RegisterPreview({ children }: { children: (register: Register) => ReactNode }) {
  const select = useRef<HTMLSelectElement>(null);
  const [register, setRegister] = useState<Register>('grafito');
  useLayoutEffect(() => {
    const root = select.current?.ownerDocument.documentElement;
    if (!root) {
      return;
    }
    const original = root.getAttribute(attribute);
    root.removeAttribute(attribute);
    return () => {
      if (original === null) {
        root.removeAttribute(attribute);
      } else {
        root.setAttribute(attribute, original);
      }
    };
  }, []);

  function change(event: ChangeEvent<HTMLSelectElement>) {
    const next = event.currentTarget.value === 'pulso' ? 'pulso' : 'grafito';
    const root = event.currentTarget.ownerDocument.documentElement;
    if (next === 'pulso') {
      root.setAttribute(attribute, next);
    } else {
      root.removeAttribute(attribute);
    }
    setRegister(next);
  }

  return (
    <>
      <label className='eg-docs-register'>
        Document register
        <select ref={select} value={register} onChange={change}>
          <option value='grafito'>Grafito (app default)</option>
          <option value='pulso'>Pulso (website)</option>
        </select>
      </label>
      <Fragment key={register}>{children(register)}</Fragment>
    </>
  );
}
