/**
 * Joint angles in radians and offsets in meters for a dog of scale 1. The dog's left is the side
 * its left legs are on; forward is where the nose points.
 */
export interface DogPose {
  /** Height of the body above its standing height; negative crouches or sits. */
  bodyLift: number;
  /** How far the body leans back from where the paws are planted, in meters. */
  bodyBack: number;
  /** Pitch of the whole body, nose up for positive. */
  bodyPitch: number;
  /** Its rump to one side and the shoulders where they are, for a dog that wags with all of it. */
  bodyYaw: number;
  /** Lean of the body, onto its left side for positive: a left turn leans left. */
  bodyRoll: number;
  /** Head against the body: turned to the left for positive. */
  headYaw: number;
  /** Nose up for positive. */
  headPitch: number;
  /** Head tipped onto its left ear for positive. */
  headTilt: number;
  /** 0 shut, 1 wide open. */
  jaw: number;
  /** -1 laid back, 0 relaxed, 1 pricked up. */
  earLeft: number;
  earRight: number;
  /** 0 carried as built, 1 raised high, -1 lowered between the hind legs. */
  tailLift: number;
  /** Sideways swing of the tail in radians, to the left for positive. */
  tailWag: number;
  /** Swing of each leg at the shoulder or hip, forward for positive. */
  frontLeftLeg: number;
  frontRightLeg: number;
  hindLeftLeg: number;
  hindRightLeg: number;
  /** Bend of each lower leg, 0 straight; the paw folds backwards. */
  frontLeftKnee: number;
  frontRightKnee: number;
  hindLeftKnee: number;
  hindRightKnee: number;
  /** Of a dog that lies on its side: how far the upper legs hang down over the lower ones. */
  droop: number;
}

/** A dog that stands there with nothing on its mind. */
export const createDogPose = (): DogPose => ({
  bodyLift: 0,
  bodyBack: 0,
  bodyPitch: 0,
  bodyYaw: 0,
  bodyRoll: 0,
  headYaw: 0,
  headPitch: 0,
  headTilt: 0,
  jaw: 0,
  earLeft: 0,
  earRight: 0,
  tailLift: 0,
  tailWag: 0,
  frontLeftLeg: 0,
  frontRightLeg: 0,
  hindLeftLeg: 0,
  hindRightLeg: 0,
  frontLeftKnee: 0,
  frontRightKnee: 0,
  hindLeftKnee: 0,
  hindRightKnee: 0,
  droop: 0,
});
