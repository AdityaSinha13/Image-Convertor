import { type Strength as Judged } from '@pixelvolt/shared';
import { motion } from 'framer-motion';

const COLOURS = ['#ff93a0', '#ff93a0', '#ffb45c', '#8fd16a', '#5fd39a'];

/** Four bars and a sentence that says what to do next. */
export const Strength = ({ judged }: { judged: Judged }) => (
  <div className="-mt-2 grid gap-1.5">
    <div aria-hidden className="grid grid-cols-4 gap-1.5">
      {[1, 2, 3, 4].map((n) => (
        <i key={n} className="h-1 overflow-hidden rounded-full bg-white/12">
          <motion.i
            className="block h-full origin-left rounded-full"
            initial={false}
            animate={{ scaleX: judged.score >= n ? 1 : 0, backgroundColor: COLOURS[judged.score] }}
          />
        </i>
      ))}
    </div>
    <p role="status" className="text-[13px] leading-snug text-muted-foreground">
      <b className="font-semibold text-foreground">{judged.label}.</b> {judged.tip}
    </p>
  </div>
);
