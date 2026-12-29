import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { Appear } from './components';

export interface EnterProps {
  children: ReactNode;
  /** its turn: 0 comes with the page, the next ones a beat later each */
  index?: number;
  /** a page that comes from the side brings its parts from the side */
  from?: 'side' | 'below';
  style?: StyleProp<ViewStyle>;
}

/** A part of a page that arrives with it, once, a beat after the part above. In a browser, see Enter.web.tsx. */
export function Enter({ children, index, style }: EnterProps) {
  return (
    <Appear index={index} style={style}>
      {children}
    </Appear>
  );
}
