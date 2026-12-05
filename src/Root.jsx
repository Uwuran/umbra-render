import React from 'react';
import { Composition } from 'remotion';
import { PilotEp1Bag1 } from './PilotEp1Bag1.jsx';
import { PilotEp1Bag1V2 } from './PilotEp1Bag1V2.jsx';
import { DemoMiraEntrance } from './DemoMiraEntrance.jsx';
import { DemoHiggsfieldCraft } from './DemoHiggsfieldCraft.jsx';
import { DemoHiggsfieldCraftV2 } from './DemoHiggsfieldCraftV2.jsx';
import { DemoHiggsfieldCraftV3 } from './DemoHiggsfieldCraftV3.jsx';
import timing from '../public/timing.json';
import timing2 from '../public/timing2.json';
import timingDemo from '../public/timing_demo.json';
import timingHiggs from '../public/timing_higgs.json';
import timingHiggs2 from '../public/timing_higgs2.json';
import timingHiggs3 from '../public/timing_higgs3.json';

export const Root = () => (
  <>
    <Composition
      id="PilotEp1Bag1"
      component={PilotEp1Bag1}
      durationInFrames={Math.round(timing.totalSec * 30) + 6}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="PilotEp1Bag1V2"
      component={PilotEp1Bag1V2}
      durationInFrames={Math.round(timing2.totalSec * 30) + 6}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="DemoMiraEntrance"
      component={DemoMiraEntrance}
      durationInFrames={Math.round(timingDemo.totalSec * 30) + 6}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="DemoHiggsfieldCraft"
      component={DemoHiggsfieldCraft}
      durationInFrames={Math.round(timingHiggs.totalSec * 30) + 6}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="DemoHiggsfieldCraftV2"
      component={DemoHiggsfieldCraftV2}
      durationInFrames={Math.round(timingHiggs2.totalSec * 30) + 6}
      fps={30}
      width={1080}
      height={1920}
    />
    <Composition
      id="DemoHiggsfieldCraftV3"
      component={DemoHiggsfieldCraftV3}
      durationInFrames={Math.round(timingHiggs3.totalSec * 30) + 6}
      fps={30}
      width={1080}
      height={1920}
    />
  </>
);
