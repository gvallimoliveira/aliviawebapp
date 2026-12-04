import type { ReactNode } from "react";
import type { SelfCheckinKey } from "@/lib/selfCheckin";
import "./checkinScaleGroups.css";

// Presentation only: the same DOM sequence preserves each pair on narrow screens.
const SCALE_PAIRS: readonly (readonly SelfCheckinKey[])[] = [
  ["pain", "soreness"],
  ["sleep", "fatigue"],
  ["stress", "readiness"],
];

const CheckinScaleGroups = ({ renderScale }: { renderScale: (key: SelfCheckinKey) => ReactNode }) => (
  <div className="checkin-scale-groups space-y-5">
    {SCALE_PAIRS.map((pair, index) => (
      <div key={pair[0]} className={`checkin-scale-pair grid grid-cols-1 gap-x-8 gap-y-4 ${index ? "border-t border-border pt-5" : ""}`}>
        {pair.map((key) => <div key={key} className="min-w-0">{renderScale(key)}</div>)}
      </div>
    ))}
  </div>
);

export default CheckinScaleGroups;