import React from "react";
import { Composition, Folder } from "remotion";
import { CommitCVPitch, PITCH_DURATION_IN_FRAMES } from "./CommitCVPitch";
import { Scene1Hook } from "./scenes/Scene1Hook";
import { Scene2InstantPipeline } from "./scenes/Scene2InstantPipeline";
import { Scene3XrayLock } from "./scenes/Scene3XrayLock";
import { Scene4AiAndLinkedIn } from "./scenes/Scene4AiAndLinkedIn";
import { Scene5AutoPrBadge } from "./scenes/Scene5AutoPrBadge";
import { Scene6Outro } from "./scenes/Scene6Outro";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="CommitCVPitch"
        component={CommitCVPitch}
        durationInFrames={PITCH_DURATION_IN_FRAMES}
        fps={30}
        width={1920}
        height={1080}
      />
      <Folder name="Scenes">
        <Composition
          id="Scene1-Hook"
          component={Scene1Hook}
          durationInFrames={155}
          fps={30}
          width={1920}
          height={1080}
        />
        <Composition
          id="Scene2-InstantPipeline"
          component={Scene2InstantPipeline}
          durationInFrames={195}
          fps={30}
          width={1920}
          height={1080}
        />
        <Composition
          id="Scene3-AtsXrayAndLocks"
          component={Scene3XrayLock}
          durationInFrames={195}
          fps={30}
          width={1920}
          height={1080}
        />
        <Composition
          id="Scene4-AiAndLinkedIn"
          component={Scene4AiAndLinkedIn}
          durationInFrames={185}
          fps={30}
          width={1920}
          height={1080}
        />
        <Composition
          id="Scene5-AutoPrAndBadge"
          component={Scene5AutoPrBadge}
          durationInFrames={180}
          fps={30}
          width={1920}
          height={1080}
        />
        <Composition
          id="Scene6-Outro"
          component={Scene6Outro}
          durationInFrames={150}
          fps={30}
          width={1920}
          height={1080}
        />
      </Folder>
    </>
  );
};
