import * as THREE from 'three';
import type { Villager } from '../types/game';

export interface HumanCharacterRig {
  root: THREE.Group;
  torsoPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftKneePivot: THREE.Group;
  rightKneePivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftElbowPivot: THREE.Group;
  rightElbowPivot: THREE.Group;
  headGroup: THREE.Group;
  hitBox: THREE.Mesh;
}

export function createLosSantosCharacter(
  villager: Villager,
): HumanCharacterRig {
  const { appearance } = villager;
  const root = new THREE.Group();
  root.scale.setScalar(0.56);

  const skinMat = new THREE.MeshStandardMaterial({ color: appearance.skinColor, roughness: 0.55 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: appearance.shirtColor, roughness: 0.5 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: appearance.pantsColor, roughness: 0.7 });
  const hairMat = new THREE.MeshStandardMaterial({ color: appearance.hairColor, roughness: 0.68 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });
  const shadesMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.8 });
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.7 });

  // Articulated Left Leg (Hip -> Thigh -> Knee -> Shin -> Sneaker)
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.16, 0.86, 0);
  const leftThigh = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.105, 0.4, 12), pantsMat);
  leftThigh.position.set(0, -0.2, 0);
  leftThigh.castShadow = true;

  const leftKneePivot = new THREE.Group();
  leftKneePivot.position.set(0, -0.4, 0);
  const leftShin = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.088, 0.36, 12), pantsMat);
  leftShin.position.set(0, -0.18, 0);
  leftShin.castShadow = true;
  const leftShoe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.34), shoeMat);
  leftShoe.position.set(0, -0.39, 0.05);
  leftShoe.castShadow = true;
  const leftSole = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.04, 0.35), soleMat);
  leftSole.position.set(0, -0.45, 0.05);
  leftKneePivot.add(leftShin, leftShoe, leftSole);
  leftLegPivot.add(leftThigh, leftKneePivot);
  root.add(leftLegPivot);

  // Articulated Right Leg
  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.16, 0.86, 0);
  const rightThigh = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.105, 0.4, 12), pantsMat);
  rightThigh.position.set(0, -0.2, 0);
  rightThigh.castShadow = true;

  const rightKneePivot = new THREE.Group();
  rightKneePivot.position.set(0, -0.4, 0);
  const rightShin = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.088, 0.36, 12), pantsMat);
  rightShin.position.set(0, -0.18, 0);
  rightShin.castShadow = true;
  const rightShoe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.34), shoeMat);
  rightShoe.position.set(0, -0.39, 0.05);
  rightShoe.castShadow = true;
  const rightSole = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.04, 0.35), soleMat);
  rightSole.position.set(0, -0.45, 0.05);
  rightKneePivot.add(rightShin, rightShoe, rightSole);
  rightLegPivot.add(rightThigh, rightKneePivot);
  root.add(rightLegPivot);

  // Articulated Upper Body Pivot (Waist -> Torso -> Arms & Neck/Head)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.88, 0);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.25, 0.86, 14), shirtMat);
  torso.scale.set(1.12, 1, 0.72);
  torso.position.set(0, 0.42, 0);
  torso.castShadow = true;
  torsoPivot.add(torso);

  // Stylish collar / belt detail
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.03, 6, 12), collarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.84, 0.02);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.07, 14), soleMat);
  belt.scale.set(1.12, 1, 0.74);
  belt.position.set(0, 0.03, 0);
  torsoPivot.add(collar, belt);

  // Left Arm (Shoulder -> Upper Arm -> Elbow -> Forearm -> Hand)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.42, 0.78, 0);
  const leftUpperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.088, 0.36, 10), shirtMat);
  leftUpperArm.position.set(0, -0.18, 0);
  leftUpperArm.castShadow = true;

  const leftElbowPivot = new THREE.Group();
  leftElbowPivot.position.set(0, -0.36, 0);
  const leftForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.07, 0.34, 10), skinMat);
  leftForearm.position.set(0, -0.17, 0);
  leftForearm.castShadow = true;
  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), skinMat);
  leftHand.position.set(0, -0.36, 0);
  leftElbowPivot.add(leftForearm, leftHand);
  leftArmPivot.add(leftUpperArm, leftElbowPivot);
  torsoPivot.add(leftArmPivot);

  // Right Arm
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.42, 0.78, 0);
  const rightUpperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.088, 0.36, 10), shirtMat);
  rightUpperArm.position.set(0, -0.18, 0);
  rightUpperArm.castShadow = true;

  const rightElbowPivot = new THREE.Group();
  rightElbowPivot.position.set(0, -0.36, 0);
  const rightForearm = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.07, 0.34, 10), skinMat);
  rightForearm.position.set(0, -0.17, 0);
  rightForearm.castShadow = true;
  const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), skinMat);
  rightHand.position.set(0, -0.36, 0);
  rightElbowPivot.add(rightForearm, rightHand);
  rightArmPivot.add(rightUpperArm, rightElbowPivot);
  torsoPivot.add(rightArmPivot);

  // Neck + Sculpted Head + Sunglasses + Nose/Mouth + Hair
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.14, 10), skinMat);
  neck.position.set(0, 0.9, 0);
  torsoPivot.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.15, 0);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 16), skinMat);
  head.scale.set(0.92, 1.05, 0.96);
  head.castShadow = true;
  headGroup.add(head);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.06), skinMat);
  nose.position.set(0, -0.02, 0.26);
  const smile = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.03), mouthMat);
  smile.position.set(0, -0.11, 0.24);
  headGroup.add(nose, smile);

  const shades = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.08), shadesMat);
  shades.position.set(0, 0.04, 0.23);
  headGroup.add(shades);

  if (appearance.hairStyle === 'cap') {
    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      shirtMat,
    );
    capDome.position.set(0, 0.05, 0);
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.28, 0.04, 12, 1, false, -0.9, 1.8),
      pantsMat,
    );
    visor.position.set(0, 0.1, 0.18);
    headGroup.add(capDome, visor);
  } else if (appearance.hairStyle === 'beanie') {
    const beanie = new THREE.Mesh(
      new THREE.SphereGeometry(0.285, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.78 }),
    );
    beanie.position.set(0, 0.06, 0);
    headGroup.add(beanie);
  } else if (appearance.hairStyle === 'bob') {
    const hairTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.285, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.65),
      hairMat,
    );
    hairTop.position.set(0, 0.04, -0.02);
    headGroup.add(hairTop);
  } else {
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      hairMat,
    );
    hair.position.set(0, 0.05, -0.01);
    headGroup.add(hair);
  }

  torsoPivot.add(headGroup);
  root.add(torsoPivot);

  const hitBox = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 0.65, 2.5, 8),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitBox.position.set(0, 1.25, 0);
  hitBox.userData.villagerId = villager.id;
  root.add(hitBox);

  return {
    root,
    torsoPivot,
    leftLegPivot,
    rightLegPivot,
    leftKneePivot,
    rightKneePivot,
    leftArmPivot,
    rightArmPivot,
    leftElbowPivot,
    rightElbowPivot,
    headGroup,
    hitBox,
  };
}

export function createLosSantosHostCharacter(): HumanCharacterRig {
  const hostRoot = new THREE.Group();
  hostRoot.scale.setScalar(0.72);

  const suitMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.38, metalness: 0.28 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });
  const tieMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.32, metalness: 0.55 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a074, roughness: 0.55 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.58 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.22, metalness: 0.88 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.28, metalness: 0.35 });

  // Articulated Suit Legs with Knees & Dress Shoes
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.18, 0.96, 0);
  const leftThigh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.115, 0.45, 12), suitMat);
  leftThigh.position.set(0, -0.22, 0);
  leftThigh.castShadow = true;
  const leftKneePivot = new THREE.Group();
  leftKneePivot.position.set(0, -0.45, 0);
  const leftShin = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.44, 12), suitMat);
  leftShin.position.set(0, -0.22, 0);
  leftShin.castShadow = true;
  const leftShoe = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.12, 0.36), shoeMat);
  leftShoe.position.set(0, -0.46, 0.06);
  leftKneePivot.add(leftShin, leftShoe);
  leftLegPivot.add(leftThigh, leftKneePivot);
  hostRoot.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.18, 0.96, 0);
  const rightThigh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.115, 0.45, 12), suitMat);
  rightThigh.position.set(0, -0.22, 0);
  rightThigh.castShadow = true;
  const rightKneePivot = new THREE.Group();
  rightKneePivot.position.set(0, -0.45, 0);
  const rightShin = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.44, 12), suitMat);
  rightShin.position.set(0, -0.22, 0);
  rightShin.castShadow = true;
  const rightShoe = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.12, 0.36), shoeMat);
  rightShoe.position.set(0, -0.46, 0.06);
  rightKneePivot.add(rightShin, rightShoe);
  rightLegPivot.add(rightThigh, rightKneePivot);
  hostRoot.add(rightLegPivot);

  // Articulated Host Torso Pivot
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.98, 0);

  const jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.3, 0.98, 14), suitMat);
  jacket.scale.set(1.14, 1, 0.72);
  jacket.position.set(0, 0.48, 0);
  jacket.castShadow = true;
  torsoPivot.add(jacket);

  const chestV = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.54, 0.08), shirtMat);
  chestV.position.set(0, 0.64, 0.22);
  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.1), tieMat);
  tie.position.set(0, 0.58, 0.24);
  const goldPocketSquare = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.04), goldMat);
  goldPocketSquare.position.set(-0.2, 0.68, 0.23);
  torsoPivot.add(chestV, tie, goldPocketSquare);

  // Left Arm + Elbow + Watch
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.48, 0.9, 0);
  const leftUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.41, 12), suitMat);
  leftUpper.position.set(0, -0.2, 0);
  leftUpper.castShadow = true;

  const leftElbowPivot = new THREE.Group();
  leftElbowPivot.position.set(0, -0.41, 0);
  const leftFore = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.078, 0.38, 12), suitMat);
  leftFore.position.set(0, -0.19, 0);
  leftFore.castShadow = true;
  const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.086, 0.05, 10), goldMat);
  watch.position.set(0, -0.34, 0);
  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), skinMat);
  leftHand.position.set(0, -0.4, 0);
  leftElbowPivot.add(leftFore, watch, leftHand);
  leftArmPivot.add(leftUpper, leftElbowPivot);
  torsoPivot.add(leftArmPivot);

  // Right Arm + Elbow + Golden Handheld Mic!
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.48, 0.9, 0);
  const rightUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.41, 12), suitMat);
  rightUpper.position.set(0, -0.2, 0);
  rightUpper.castShadow = true;

  const rightElbowPivot = new THREE.Group();
  rightElbowPivot.position.set(0, -0.41, 0);
  const rightFore = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.078, 0.38, 12), suitMat);
  rightFore.position.set(0, -0.19, 0);
  rightFore.castShadow = true;
  const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), skinMat);
  rightHand.position.set(0, -0.4, 0);

  const micHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.24, 10), goldMat);
  micHandle.position.set(0, -0.44, 0.12);
  micHandle.rotation.x = Math.PI / 3;
  const micHead = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 12), goldMat);
  micHead.position.set(0, -0.37, 0.24);
  rightElbowPivot.add(rightFore, rightHand, micHandle, micHead);
  rightArmPivot.add(rightUpper, rightElbowPivot);
  torsoPivot.add(rightArmPivot);

  // Neck + Sculpted Host Head + Headset Mic + Aviators
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.12, 0.15, 10), skinMat);
  neck.position.set(0, 1.02, 0);
  torsoPivot.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.28, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 18), skinMat);
  head.scale.set(0.92, 1.05, 0.96);
  head.castShadow = true;
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.31, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hairMat,
  );
  hair.position.set(0, 0.06, -0.01);
  const shades = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.1, 0.09),
    new THREE.MeshStandardMaterial({ color: 0x020617, roughness: 0.08, metalness: 0.88 }),
  );
  shades.position.set(0, 0.04, 0.25);
  const smile = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.028, 0.03),
    new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.6 }),
  );
  smile.position.set(0, -0.12, 0.265);
  headGroup.add(head, hair, shades, smile);
  torsoPivot.add(headGroup);
  hostRoot.add(torsoPivot);

  const hitBox = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 0.8, 2.8, 8),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitBox.position.set(0, 1.4, 0);
  hostRoot.add(hitBox);

  return {
    root: hostRoot,
    torsoPivot,
    leftLegPivot,
    rightLegPivot,
    leftKneePivot,
    rightKneePivot,
    leftArmPivot,
    rightArmPivot,
    leftElbowPivot,
    rightElbowPivot,
    headGroup,
    hitBox,
  };
}
