import type { HomeTemplateProps } from './types';
import { HomeTemplateContext, useHomeTemplate } from './useHomeTemplate';

/** A passive page frame for the HomeTemplate effect layers. */
export function HomeTemplate(props: HomeTemplateProps) {
  const shell = useHomeTemplate(props);
  return (
    <HomeTemplateContext.Provider value={shell.register}>
      <div {...shell.native} ref={shell.rootRef} className={shell.rootClass}>
        <canvas ref={shell.ambientRef} aria-hidden='true' className={shell.ambientClass} style={shell.ambientStyle} />
        <div aria-hidden='true' className={shell.vignetteClass}>
          <svg aria-hidden='true' focusable='false' className={shell.lightViewportClass}>
            <foreignObject ref={shell.lightRef} width={0} height={0} opacity={0}>
              <div className={shell.lightRadialClass} />
            </foreignObject>
          </svg>
        </div>
        <canvas ref={shell.isotipoRef} aria-hidden='true' className={shell.isotipoClass} style={shell.isotipoStyle} />
        <div ref={shell.contentRef} className={shell.contentClass}>
          {shell.children}
        </div>
      </div>
    </HomeTemplateContext.Provider>
  );
}
