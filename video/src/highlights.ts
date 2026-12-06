// Zoom-and-box callouts, per scene (index = narration paragraph - 1). Times are seconds from the scene's start;
// boxes are [x, y, w, h] in the 1920x1080 frame (the 1920x934 recording sits 73 px down). Each box was read off
// a frame of public/scenes/NN.mp4 at that time; a scene whose recording changes must be re-checked.
export type Callout = { from: number; to: number; box: [number, number, number, number]; zoom?: number };

export const CALLOUTS: Callout[][] = [
  // 1 hero: claimed 3 HBAR against audited 0.3 HBAR
  [{ from: 1.5, to: 9, box: [500, 480, 910, 170], zoom: 1.2 }],
  // 2
  [],
  // 3 /verify: the hash computed in the browser equals the one the reviewers signed
  [{ from: 13, to: 23, box: [500, 392, 740, 145], zoom: 1.35 }],
  // 4 ENS table: ramai, pruned, with its disclosed account
  [{ from: 2, to: 8, box: [500, 280, 900, 66], zoom: 1.15 }],
  // 5
  [],
  // 6 timeline: traced to ramai, two of three sign, bond slashed; then the name pruned
  [{ from: 3, to: 11, box: [500, 226, 890, 180], zoom: 1.2 }, { from: 15, to: 21, box: [500, 582, 760, 44] }],
  // 7 what the chain refused, then the owner's early approve reverted on Etherscan,
  [{ from: 1, to: 8.5, box: [500, 274, 900, 184], zoom: 1.15 }, { from: 14, to: 18.5, box: [610, 718, 620, 66], zoom: 1.3 },
    // then, after the lock: the owner's approve succeeds on Etherscan, and the dashboard records it
    { from: 19.4, to: 22.4, box: [270, 350, 860, 230], zoom: 1.2 }, { from: 22.9, to: 27, box: [500, 525, 760, 235], zoom: 1.15 }],
  // 8
  [],
  // 9 earn-out paragraph, then our books: 0.1 HBAR from outside, net -2.7
  [{ from: 2, to: 10, box: [500, 150, 740, 260] }, { from: 28.5, to: 38, box: [500, 350, 900, 150], zoom: 1.25 }],
  // 10 the ENS app resolving kopi.live.alih.eth: avatar and the live audit, answered over CCIP-read
  [{ from: 2.6, to: 7, box: [530, 500, 860, 212], zoom: 1.25 }],
];
