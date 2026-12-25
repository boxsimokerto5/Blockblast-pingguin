import * as THREE from 'three';

export type PenguinMood =
  | 'idle'
  | 'wave'
  | 'excited'
  | 'hop'
  | 'celebrate'
  | 'nervous'
  | 'sad';

export interface PenguinRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  scarfTail: THREE.Mesh;
  shadow: THREE.Mesh;
  setMood: (mood: PenguinMood, intensity?: number) => void;
  update: (dt: number, elapsed: number, lookTargetX: number) => void;
  dispose: () => void;
}

interface PenguinOptions {
  scale?: number;
  withBeanie?: boolean;
  scarfColor?: number;
  beanieColor?: number;
  shadowTexture: THREE.Texture;
}

/**
 * Composite 11-part procedural penguin mascot grounded flush at bottom-center (y = 0).
 */
export function createPenguin(options: PenguinOptions): PenguinRig {
  const {
    scale = 1,
    withBeanie = true,
    scarfColor = 0xe85346,
    beanieColor = 0x2b7cc9,
    shadowTexture,
  } = options;

  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();
  root.scale.setScalar(scale);

  // Soft contact shadow grounded right above snow surface
  const shadowGeo = track(new THREE.PlaneGeometry(1.75, 1.55));
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    })
  );
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  // Shared materials with varied roughness/metalness between adjacent parts
  const featherDarkMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1d2d44,
      roughness: 0.68,
      metalness: 0.04,
    })
  );
  const bellyMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf6f9fc,
      roughness: 0.85,
      metalness: 0.0,
    })
  );
  const beakMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.34,
      metalness: 0.08,
    })
  );
  const eyeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.1,
      metalness: 0.25,
    })
  );
  const catchlightMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
    })
  );
  const blushMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf48c94,
      roughness: 0.88,
      metalness: 0.0,
      transparent: true,
      opacity: 0.72,
    })
  );
  const knitScarfMat = track(
    new THREE.MeshStandardMaterial({
      color: scarfColor,
      roughness: 0.92,
      metalness: 0.0,
    })
  );
  const beanieMat = track(
    new THREE.MeshStandardMaterial({
      color: beanieColor,
      roughness: 0.9,
      metalness: 0.0,
    })
  );

  // Pivot for bouncy body animations
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // 1. Webbed feet grounded flush at y = 0
  const footShape = new THREE.Shape();
  footShape.moveTo(0, -0.14);
  footShape.quadraticCurveTo(0.22, -0.05, 0.2, 0.22);
  footShape.quadraticCurveTo(0.08, 0.3, 0, 0.22);
  footShape.quadraticCurveTo(-0.08, 0.3, -0.2, 0.22);
  footShape.quadraticCurveTo(-0.22, -0.05, 0, -0.14);
  const footGeo = track(
    new THREE.ExtrudeGeometry(footShape, {
      depth: 0.075,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    })
  );
  footGeo.rotateX(Math.PI / 2);

  const leftFoot = new THREE.Mesh(footGeo, beakMat);
  leftFoot.position.set(-0.26, 0.1, 0.22);
  leftFoot.rotation.y = 0.22;
  leftFoot.castShadow = true;
  leftFoot.receiveShadow = true;
  bodyPivot.add(leftFoot);

  const rightFoot = new THREE.Mesh(footGeo, beakMat);
  rightFoot.position.set(0.26, 0.1, 0.22);
  rightFoot.rotation.y = -0.22;
  rightFoot.castShadow = true;
  rightFoot.receiveShadow = true;
  bodyPivot.add(rightFoot);

  // 2. Primary silhouette: teardrop penguin torso via LatheGeometry
  const torsoPts = [
    new THREE.Vector2(0.001, 0.06),
    new THREE.Vector2(0.36, 0.08),
    new THREE.Vector2(0.56, 0.28),
    new THREE.Vector2(0.62, 0.62),
    new THREE.Vector2(0.55, 0.98),
    new THREE.Vector2(0.41, 1.24),
    new THREE.Vector2(0.28, 1.32),
    new THREE.Vector2(0.001, 1.34),
  ];
  const torsoGeo = track(new THREE.LatheGeometry(torsoPts, 28));
  const torso = new THREE.Mesh(torsoGeo, featherDarkMat);
  torso.scale.set(1.0, 1.0, 0.92);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  // 3. Snow-white belly patch curving smoothly on front
  const bellyGeo = track(new THREE.SphereGeometry(0.49, 24, 20));
  const belly = new THREE.Mesh(bellyGeo, bellyMat);
  belly.position.set(0, 0.62, 0.21);
  belly.scale.set(0.88, 1.08, 0.72);
  belly.receiveShadow = true;
  bodyPivot.add(belly);

  // 4. Tail feather wedge
  const tailGeo = track(new THREE.ConeGeometry(0.18, 0.34, 12));
  const tail = new THREE.Mesh(tailGeo, featherDarkMat);
  tail.position.set(0, 0.26, -0.54);
  tail.rotation.x = -Math.PI * 0.68;
  tail.castShadow = true;
  bodyPivot.add(tail);

  // 5. Articulated flippers hinged at shoulders
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.08);
  wingShape.quadraticCurveTo(0.16, 0.02, 0.14, -0.45);
  wingShape.quadraticCurveTo(0.06, -0.68, -0.02, -0.64);
  wingShape.quadraticCurveTo(-0.14, -0.35, -0.1, 0.06);
  wingShape.closePath();
  const wingGeo = track(
    new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.03,
      bevelSegments: 2,
    })
  );
  wingGeo.center();
  wingGeo.translate(0, -0.26, 0);

  const leftWing = new THREE.Group();
  leftWing.position.set(-0.56, 1.05, 0.04);
  const leftWingMesh = new THREE.Mesh(wingGeo, featherDarkMat);
  leftWingMesh.rotation.y = Math.PI / 2;
  leftWingMesh.castShadow = true;
  leftWing.add(leftWingMesh);
  leftWing.rotation.z = -0.32;
  bodyPivot.add(leftWing);

  const rightWing = new THREE.Group();
  rightWing.position.set(0.56, 1.05, 0.04);
  const rightWingMesh = new THREE.Mesh(wingGeo, featherDarkMat);
  rightWingMesh.rotation.y = -Math.PI / 2;
  rightWingMesh.castShadow = true;
  rightWing.add(rightWingMesh);
  rightWing.rotation.z = 0.32;
  bodyPivot.add(rightWing);

  // 6. Cozy knitted scarf collar + trailing tail
  const scarfCollarGeo = track(new THREE.TorusGeometry(0.41, 0.095, 14, 28));
  const scarfCollar = new THREE.Mesh(scarfCollarGeo, knitScarfMat);
  scarfCollar.rotation.x = Math.PI / 2 + 0.08;
  scarfCollar.position.set(0, 1.18, 0.04);
  scarfCollar.castShadow = true;
  bodyPivot.add(scarfCollar);

  const scarfStripeGeo = track(new THREE.TorusGeometry(0.42, 0.03, 8, 28));
  const scarfStripe = new THREE.Mesh(scarfStripeGeo, bellyMat);
  scarfStripe.rotation.x = Math.PI / 2 + 0.08;
  scarfStripe.position.set(0, 1.18, 0.04);
  bodyPivot.add(scarfStripe);

  const tailRibbonGeo = track(new THREE.BoxGeometry(0.16, 0.44, 0.065));
  tailRibbonGeo.translate(0, -0.2, 0);
  const scarfTail = new THREE.Mesh(tailRibbonGeo, knitScarfMat);
  scarfTail.position.set(0.28, 1.15, 0.34);
  scarfTail.rotation.set(-0.28, 0.25, 0.26);
  scarfTail.castShadow = true;
  bodyPivot.add(scarfTail);

  // 7. Head group for independent tilt & tracking
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.48, 0.02);
  bodyPivot.add(headGroup);

  const headGeo = track(new THREE.SphereGeometry(0.46, 26, 22));
  const headMesh = new THREE.Mesh(headGeo, featherDarkMat);
  headMesh.scale.set(1.04, 0.96, 0.98);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // Face white mask ovals (iconic penguin cheeks)
  const faceGeo = track(new THREE.SphereGeometry(0.29, 18, 16));
  const leftFace = new THREE.Mesh(faceGeo, bellyMat);
  leftFace.position.set(-0.15, -0.04, 0.27);
  leftFace.scale.set(0.84, 0.92, 0.62);
  headGroup.add(leftFace);

  const rightFace = new THREE.Mesh(faceGeo, bellyMat);
  rightFace.position.set(0.15, -0.04, 0.27);
  rightFace.scale.set(0.84, 0.92, 0.62);
  headGroup.add(rightFace);

  // 8. Expressive glossy eyes with white catchlights
  const eyeGeo = track(new THREE.SphereGeometry(0.072, 16, 14));
  const catchGeo = track(new THREE.SphereGeometry(0.026, 10, 10));

  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.18, 0.06, 0.41);
  headGroup.add(leftEye);

  const leftCatch = new THREE.Mesh(catchGeo, catchlightMat);
  leftCatch.position.set(-0.02, 0.024, 0.06);
  leftEye.add(leftCatch);

  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.18, 0.06, 0.41);
  headGroup.add(rightEye);

  const rightCatch = new THREE.Mesh(catchGeo, catchlightMat);
  rightCatch.position.set(-0.02, 0.024, 0.06);
  rightEye.add(rightCatch);

  // 9. Rosy cheeks
  const blushGeo = track(new THREE.SphereGeometry(0.065, 12, 10));
  const leftBlush = new THREE.Mesh(blushGeo, blushMat);
  leftBlush.position.set(-0.27, -0.06, 0.37);
  leftBlush.scale.set(1.25, 0.72, 0.4);
  headGroup.add(leftBlush);

  const rightBlush = new THREE.Mesh(blushGeo, blushMat);
  rightBlush.position.set(0.27, -0.06, 0.37);
  rightBlush.scale.set(1.25, 0.72, 0.4);
  headGroup.add(rightBlush);

  // 10. Two-part rounded beak
  const upperBeakGeo = track(new THREE.ConeGeometry(0.115, 0.27, 14));
  upperBeakGeo.rotateX(Math.PI / 2 + 0.14);
  const upperBeak = new THREE.Mesh(upperBeakGeo, beakMat);
  upperBeak.position.set(0, -0.04, 0.51);
  upperBeak.scale.set(1.18, 0.68, 1.0);
  upperBeak.castShadow = true;
  headGroup.add(upperBeak);

  const lowerBeakGeo = track(new THREE.ConeGeometry(0.085, 0.2, 12));
  lowerBeakGeo.rotateX(Math.PI / 2 - 0.12);
  const lowerBeak = new THREE.Mesh(lowerBeakGeo, beakMat);
  lowerBeak.position.set(0, -0.095, 0.48);
  lowerBeak.scale.set(1.05, 0.55, 1.0);
  headGroup.add(lowerBeak);

  // 11. Optional winter beanie with fluffy brim and pom-pom
  if (withBeanie) {
    const hatGroup = new THREE.Group();
    hatGroup.position.set(0, 0.27, -0.04);
    hatGroup.rotation.x = -0.18;

    const domeGeo = track(
      new THREE.SphereGeometry(0.41, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.58)
    );
    const dome = new THREE.Mesh(domeGeo, beanieMat);
    dome.scale.set(1.02, 0.92, 1.0);
    dome.castShadow = true;
    hatGroup.add(dome);

    const brimGeo = track(new THREE.TorusGeometry(0.39, 0.082, 12, 26));
    const brim = new THREE.Mesh(brimGeo, bellyMat);
    brim.rotation.x = Math.PI / 2;
    brim.position.y = 0.02;
    brim.castShadow = true;
    hatGroup.add(brim);

    const pomGeo = track(new THREE.SphereGeometry(0.115, 14, 12));
    const pom = new THREE.Mesh(pomGeo, bellyMat);
    pom.position.set(0, 0.42, -0.04);
    pom.castShadow = true;
    hatGroup.add(pom);

    headGroup.add(hatGroup);
  }

  // Animation state
  let mood: PenguinMood = 'idle';
  let moodTimer = 0;
  let moodIntensity = 1;
  let blinkTimer = 2.4;
  let isBlinking = false;
  let jumpVel = 0;
  let jumpY = 0;
  let spinAngle = 0;
  let targetSpin = 0;
  let smoothLookY = 0;
  let smoothTiltZ = 0;

  function setMood(nextMood: PenguinMood, intensity = 1): void {
    mood = nextMood;
    moodIntensity = intensity;
    if (nextMood === 'hop') {
      moodTimer = 0.52;
      jumpVel = Math.max(jumpVel, 3.6 + intensity * 0.7);
    } else if (nextMood === 'celebrate') {
      moodTimer = Math.min(1.6, 0.95 + intensity * 0.25);
      jumpVel = 5.4 + Math.min(intensity, 3) * 0.9;
      if (intensity >= 2) {
        targetSpin += Math.PI * 2;
      }
    } else if (nextMood === 'excited') {
      moodTimer = 0.2;
    } else if (nextMood === 'wave') {
      moodTimer = 999;
    } else if (nextMood === 'sad') {
      moodTimer = 999;
    } else {
      moodTimer = 0;
    }
  }

  function update(dt: number, elapsed: number, lookTargetX: number): void {
    // Periodic natural blink
    blinkTimer -= dt;
    if (blinkTimer <= 0) {
      if (isBlinking) {
        isBlinking = false;
        blinkTimer = 2.2 + Math.random() * 2.8;
      } else {
        isBlinking = true;
        blinkTimer = 0.12;
      }
    }
    const eyeScaleY = mood === 'celebrate' ? 0.5 : isBlinking ? 0.12 : 1;
    leftEye.scale.y = THREE.MathUtils.damp(leftEye.scale.y, eyeScaleY, 22, dt);
    rightEye.scale.y = THREE.MathUtils.damp(rightEye.scale.y, eyeScaleY, 22, dt);

    // Timed mood decay back to idle
    if (mood === 'hop' || mood === 'celebrate') {
      moodTimer -= dt;
      if (moodTimer <= 0 && jumpY <= 0.01) {
        mood = 'idle';
      }
    } else if (mood === 'excited') {
      moodTimer -= dt;
      if (moodTimer <= 0) mood = 'idle';
    }

    // Simple jump gravity
    if (jumpY > 0 || jumpVel > 0) {
      jumpVel -= 18 * dt;
      jumpY += jumpVel * dt;
      if (jumpY <= 0) {
        jumpY = 0;
        jumpVel = mood === 'celebrate' && moodTimer > 0.25 ? 4.2 : 0;
      }
    }

    // Spin easing on big combos
    spinAngle = THREE.MathUtils.damp(spinAngle, targetSpin, 6.5, dt);
    if (Math.abs(targetSpin - spinAngle) < 0.02 && targetSpin !== 0) {
      targetSpin = 0;
      spinAngle = 0;
    }

    // Contact shadow shrinks slightly while airborne
    const sFactor = THREE.MathUtils.clamp(1 - jumpY * 0.24, 0.55, 1);
    shadow.scale.setScalar(sFactor);
    shadowMat.opacity = 0.52 * sFactor;

    let bodyBob = Math.sin(elapsed * 2.4) * 0.03;
    let bodyRoll = Math.sin(elapsed * 1.45) * 0.04;
    let bodyPitch = 0;
    let lWingZ = -0.34 + Math.sin(elapsed * 2.1) * 0.06;
    let rWingZ = 0.34 - Math.sin(elapsed * 2.1) * 0.06;
    let headPitch = 0;
    let scaleY = 1 + Math.sin(elapsed * 2.4) * 0.016;
    let scaleXZ = 1 - Math.sin(elapsed * 2.4) * 0.008;

    if (mood === 'wave') {
      bodyBob = Math.abs(Math.sin(elapsed * 3.1)) * 0.06;
      bodyRoll = Math.sin(elapsed * 1.9) * 0.07;
      rWingZ = 1.95 + Math.sin(elapsed * 9.5) * 0.38;
      lWingZ = -0.45 + Math.sin(elapsed * 3.1) * 0.1;
    } else if (mood === 'excited') {
      bodyBob = Math.abs(Math.sin(elapsed * 14)) * 0.14;
      lWingZ = -1.55 - Math.sin(elapsed * 20) * 0.35;
      rWingZ = 1.55 + Math.sin(elapsed * 20) * 0.35;
      headPitch = -0.14;
      scaleY = 1.04;
      scaleXZ = 0.97;
    } else if (mood === 'hop') {
      lWingZ = -1.25 - Math.sin(elapsed * 18) * 0.25;
      rWingZ = 1.25 + Math.sin(elapsed * 18) * 0.25;
      scaleY = jumpVel > 0.5 ? 1.08 : 0.96;
      scaleXZ = jumpVel > 0.5 ? 0.94 : 1.04;
    } else if (mood === 'celebrate') {
      lWingZ = -1.8 - Math.sin(elapsed * 24) * 0.48;
      rWingZ = 1.8 + Math.sin(elapsed * 24) * 0.48;
      headPitch = -0.16 * Math.min(moodIntensity, 2);
      scaleY = jumpY > 0.15 ? 1.1 : 0.93;
      scaleXZ = jumpY > 0.15 ? 0.93 : 1.07;
    } else if (mood === 'nervous') {
      bodyRoll = Math.sin(elapsed * 6.5) * 0.13;
      bodyPitch = 0.08;
      lWingZ = -0.58;
      rWingZ = 0.58;
      headPitch = 0.12;
    } else if (mood === 'sad') {
      bodyBob = -0.05;
      bodyPitch = 0.14;
      bodyRoll = Math.sin(elapsed * 1.4) * 0.03;
      headPitch = 0.26;
      lWingZ = -0.12;
      rWingZ = 0.12;
      scaleY = 0.95;
      scaleXZ = 1.04;
    }

    bodyPivot.position.y = jumpY + Math.max(0, bodyBob);
    bodyPivot.rotation.z = THREE.MathUtils.damp(bodyPivot.rotation.z, bodyRoll, 9, dt);
    bodyPivot.rotation.x = THREE.MathUtils.damp(bodyPivot.rotation.x, bodyPitch, 8, dt);
    bodyPivot.rotation.y = spinAngle;
    bodyPivot.scale.set(
      THREE.MathUtils.damp(bodyPivot.scale.x, scaleXZ, 12, dt),
      THREE.MathUtils.damp(bodyPivot.scale.y, scaleY, 12, dt),
      THREE.MathUtils.damp(bodyPivot.scale.z, scaleXZ, 12, dt)
    );

    leftWing.rotation.z = THREE.MathUtils.damp(leftWing.rotation.z, lWingZ, 14, dt);
    rightWing.rotation.z = THREE.MathUtils.damp(rightWing.rotation.z, rWingZ, 14, dt);

    // Scarf tail gentle arctic breeze flutter
    scarfTail.rotation.x =
      -0.28 + Math.sin(elapsed * 4.2) * 0.08 - Math.min(0.45, Math.abs(jumpVel) * 0.07);
    scarfTail.rotation.z = 0.26 + Math.sin(elapsed * 3.1) * 0.07;

    // Gentle head tracking toward pointer / dragged block
    const desiredLook = THREE.MathUtils.clamp(lookTargetX * 0.38, -0.45, 0.45);
    smoothLookY = THREE.MathUtils.damp(smoothLookY, desiredLook, 6, dt);
    smoothTiltZ = THREE.MathUtils.damp(
      smoothTiltZ,
      mood === 'sad' ? Math.sin(elapsed * 2.2) * 0.08 : -desiredLook * 0.22,
      6,
      dt
    );
    headGroup.rotation.y = smoothLookY;
    headGroup.rotation.z = smoothTiltZ;
    headGroup.rotation.x = THREE.MathUtils.damp(headGroup.rotation.x, headPitch, 8, dt);
  }

  function dispose(): void {
    disposables.forEach((d) => d.dispose());
  }

  return {
    root,
    bodyPivot,
    headGroup,
    leftWing,
    rightWing,
    leftEye,
    rightEye,
    scarfTail,
    shadow,
    setMood,
    update,
    dispose,
  };
}
