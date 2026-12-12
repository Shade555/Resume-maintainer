import React from "react";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import { Scene1Hook } from "./scenes/Scene1Hook";
import { Scene2InstantPipeline } from "./scenes/Scene2InstantPipeline";
import { Scene3XrayLock } from "./scenes/Scene3XrayLock";
import { Scene4AiAndLinkedIn } from "./scenes/Scene4AiAndLinkedIn";
import { Scene5AutoPrBadge } from "./scenes/Scene5AutoPrBadge";
import { Scene6Outro } from "./scenes/Scene6Outro";

export const PITCH_DURATION_IN_FRAMES = 985;

export const CommitCVPitch: React.FC = () => {
  return (
    <TransitionSeries>
      <TransitionSeries.Sequence name="Hook: Raw LaTeX vs Typst WASM" durationInFrames={155}>
        <Scene1Hook />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={slide({ direction: "from-right" })}
        timing={linearTiming({ durationInFrames: 15 })}
      />
      <TransitionSeries.Sequence name="Zero-Login Instant Pipeline" durationInFrames={195}>
        <Scene2InstantPipeline />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={wipe({ direction: "from-left" })}
        timing={linearTiming({ durationInFrames: 15 })}
      />
      <TransitionSeries.Sequence name="Studio Lock Latches & ATS X-Ray" durationInFrames={195}>
        <Scene3XrayLock />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={slide({ direction: "from-right" })}
        timing={linearTiming({ durationInFrames: 15 })}
      />
      <TransitionSeries.Sequence name="3-Mode AI & Compliant LinkedIn" durationInFrames={185}>
        <Scene4AiAndLinkedIn />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={fade()}
        timing={linearTiming({ durationInFrames: 15 })}
      />
      <TransitionSeries.Sequence name="GitHub Action Auto-PR & Live Badge" durationInFrames={180}>
        <Scene5AutoPrBadge />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={slide({ direction: "from-bottom" })}
        timing={linearTiming({ durationInFrames: 15 })}
      />
      <TransitionSeries.Sequence name="Outro & GitHub Star CTA" durationInFrames={150}>
        <Scene6Outro />
      </TransitionSeries.Sequence>
    </TransitionSeries>
  );
};
