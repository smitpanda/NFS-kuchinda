import * as CANNON from 'cannon-es';
import * as THREE from 'three';
import { GUARDRAIL_OFFSET } from './track.js';

const GEAR_SPEEDS_KMH = [0, 62, 108, 152, 196, 238, 305];

/**
 * Arcade-sim racing physics controller backed by cannon-es rigid-body dynamics.
 * Fixed-timestep updates, zero-seam spline surface alignment, weighty drift slip angle,
 * NOS boost surge, and smooth guardrail sliding deflection.
 */
export class CarPhysics {
  constructor(track) {
    this.track = track;

    this.world = new CANNON.World({
      gravity: new CANNON.Vec3(0, -18, 0),
    });
    this.world.broadphase = new CANNON.NaiveBroadphase();
    this.world.solver.iterations = 4;

    // Safety ground plane
    const groundBody = new CANNON.Body({
      type: CANNON.Body.STATIC,
      shape: new CANNON.Plane(),
      position: new CANNON.Vec3(0, -12, 0),
    });
    groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    this.world.addBody(groundBody);

    // Car rigid body (1350 kg sports coupe)
    this.body = new CANNON.Body({
      mass: 1350,
      shape: new CANNON.Box(new CANNON.Vec3(1.0, 0.5, 2.2)),
      linearDamping: 0.04,
      angularDamping: 0.65,
    });
    this.body.fixedRotation = true;
    this.world.addBody(this.body);

    // Vehicle tuning profile (defaults overridden by setVehicleProfile)
    this.profile = {
      maxSpeedMs: 85.0,
      nosTopBoostMs: 14.0,
      accelBase: 25.0,
      nosAccel: 19.0,
      turnRate: 2.08,
      latGrip: 9.4,
      driftGrip: 2.1,
      mass: 1460,
    };

    // Car state
    this.heading = 0; // Radians around +Y (0 faces +Z)
    this.yawRate = 0;
    this.steerAngle = 0;
    this.speedMs = 0;
    this.speedKmh = 0;
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.driftAmount = 0;
    this.nos = 1.0; // 0..1
    this.isNosActive = false;
    this.isBraking = false;
    this.isDrifting = false;
    this.onCurb = false;
    this.weatherGrip = 1.0;
    this.topSpeedKmh = 0;
    this.gear = 1;
    this.rpmNorm = 0.2;
    this.pitch = 0;
    this.roll = 0;
    this.lastImpact = null;
    this.impactCooldown = 0;

    // Surface frame cache
    this.trackSample = null;
    this.orientation = new THREE.Quaternion();
    this.visualPos = new THREE.Vector3();

    // Race timing state
    this.lap = 1;
    this.lapStartTime = 0;
    this.raceTime = 0;
    this.bestLapMs = null;
    this.currentLapMs = 0;
    this.lastT = 0;
    this.passedHalfway = false;
    this.hasStarted = false;

    this.resetToStart();
  }

  setTrack(track) {
    this.track = track;
    this.resetToStart();
  }

  grantNos(amount) {
    this.nos = Math.min(1.0, this.nos + amount);
  }

  setVehicleProfile(vehicle) {
    if (!vehicle?.physics) return;
    this.profile = { ...vehicle.physics };
    this.body.mass = this.profile.mass;
    this.body.updateMassProperties();
  }

  resetToStart() {
    const sf = this.track.startFrame;
    // Pole rear-left grid spot cleanly behind start line (4-car 2x2 pack)
    const startPos = sf.pos.clone().addScaledVector(sf.tan, -14.5).addScaledVector(sf.right, -3.4);
    this.body.position.set(startPos.x, startPos.y + 0.05, startPos.z);
    this.body.velocity.set(0, 0, 0);
    this.body.force.set(0, 0, 0);
    this.heading = Math.atan2(sf.tan.x, sf.tan.z);
    this.yawRate = 0;
    this.steerAngle = 0;
    this.speedMs = 0;
    this.speedKmh = 0;
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.driftAmount = 0;
    this.nos = 1.0;
    this.isNosActive = false;
    this.isBraking = false;
    this.isDrifting = false;
    this.onCurb = false;
    this.weatherGrip = 1.0;
    this.topSpeedKmh = 0;
    this.gear = 1;
    this.rpmNorm = 0.16;
    this.pitch = 0;
    this.roll = 0;
    this.trackSample = this.track.queryNearest(startPos, 0);
    this.lastT = this.trackSample.t;
    this.passedHalfway = false;
    this.lap = 1;
    this.raceTime = 0;
    this.currentLapMs = 0;
    this.bestLapMs = null;
    this.topSpeedKmh = 0;
    this.onCurb = false;
    this.hasStarted = false;
    this._syncOrientation();
    this.visualPos.set(startPos.x, startPos.y, startPos.z);
  }

  /**
   * Fixed-timestep physics tick (`dt` clamped to <= 0.05s).
   */
  step(rawDt, input) {
    const dt = Math.min(rawDt, 0.05);
    this.impactCooldown = Math.max(0, this.impactCooldown - dt);
    this.lastImpact = null;
    this.lapCompletedFlag = false;

    const throttle = input.throttle ? 1 : 0;
    const brake = input.brake ? 1 : 0;
    const handbrake = !!input.handbrake;
    const steerInput = THREE.MathUtils.clamp(
      (input.left ? 1 : 0) - (input.right ? 1 : 0) + (input.gyroSteer || 0),
      -1,
      1
    );

    if (input.frozen) {
      this.speedMs = 0;
      this.speedKmh = 0;
      this.rpmNorm = THREE.MathUtils.lerp(this.rpmNorm, throttle ? 0.72 : 0.16, 1 - Math.exp(-8 * dt));
      this._syncOrientation();
      return;
    }

    if ((throttle || input.nos) && !this.hasStarted) {
      this.hasStarted = true;
    }

    // Current forward & right vectors in XZ
    const fwdX = Math.sin(this.heading);
    const fwdZ = Math.cos(this.heading);
    const rightX = Math.cos(this.heading);
    const rightZ = -Math.sin(this.heading);

    // Project body velocity onto car local basis
    let vx = this.body.velocity.x;
    let vz = this.body.velocity.z;
    let vFwd = vx * fwdX + vz * fwdZ;
    let vLat = vx * rightX + vz * rightZ;

    // Speed metrics
    const speedAbs = Math.hypot(vx, vz);
    const speedKmhNow = speedAbs * 3.6;

    // NOS boost logic
    const wantsNos = !!input.nos && this.nos > 0.02 && vFwd > -2;
    this.isNosActive = wantsNos;
    if (this.isNosActive) {
      this.nos = Math.max(0, this.nos - dt * 0.24);
    } else {
      // Passive trickle + bonus recharge on drift
      const driftCharge = this.driftAmount * 0.14;
      this.nos = Math.min(1, this.nos + dt * (0.045 + driftCharge));
    }

    // Smooth steering angle with gentle high-speed narrowing
    const steerScale = THREE.MathUtils.lerp(1.0, 0.48, THREE.MathUtils.clamp(speedKmhNow / 250, 0, 1));
    const targetSteer = steerInput * 0.56 * steerScale;
    this.steerAngle = THREE.MathUtils.lerp(this.steerAngle, targetSteer, 1 - Math.exp(-11 * dt));

    // Drift detection (handbrake + steer, or braking hard while turning fast)
    const driftTrigger =
      speedKmhNow > 42 &&
      (handbrake || (brake && Math.abs(steerInput) > 0.2 && speedKmhNow > 68));
    const slipAngle = Math.abs(Math.atan2(vLat, Math.max(4, Math.abs(vFwd))));
    this.isDrifting = driftTrigger || (slipAngle > 0.16 && speedKmhNow > 36);

    // Drive & Braking acceleration tuned per vehicle profile
    const prof = this.profile;
    const maxSpeedMs = this.isNosActive ? prof.maxSpeedMs + prof.nosTopBoostMs : prof.maxSpeedMs;
    let accel = 0;
    if (throttle) {
      const speedFrac = THREE.MathUtils.clamp(vFwd / maxSpeedMs, 0, 1);
      accel += prof.accelBase * (1 - 0.60 * speedFrac * speedFrac);
    }
    if (this.isNosActive) {
      accel += prof.nosAccel;
    }

    this.isBraking = false;
    if (brake) {
      if (vFwd > 1.5) {
        accel -= 30.0;
        this.isBraking = true;
      } else {
        accel -= 11.5;
      }
    }
    if (handbrake && vFwd > 2) {
      accel -= 8.5;
      this.isBraking = true;
    }

    // Apply aerodynamic drag + rolling resistance
    const drag = 0.0031 * vFwd * Math.abs(vFwd) + 0.36 * vFwd;
    vFwd += (accel - drag) * dt;

    if (vFwd < -18) vFwd = -18;
    if (vFwd > maxSpeedMs) {
      vFwd = THREE.MathUtils.lerp(vFwd, maxSpeedMs, 1 - Math.exp(-3.5 * dt));
    }

    // Crisp yaw steering & weighty drift rotation
    const speedDir = vFwd >= -0.2 ? 1 : -1;
    const turnAuthority = THREE.MathUtils.clamp(speedAbs / 12, 0, 1);
    const driftTurnBoost = driftTrigger ? 1.48 : this.isDrifting ? 1.18 : 1.0;
    const targetYawRate = steerInput * prof.turnRate * steerScale * driftTurnBoost * turnAuthority * speedDir;
    const yawResp = driftTrigger ? 6.5 : 10.5;
    this.yawRate = THREE.MathUtils.lerp(this.yawRate, targetYawRate, 1 - Math.exp(-yawResp * dt));
    this.heading += this.yawRate * dt;

    if (driftTrigger && Math.abs(steerInput) > 0.1) {
      vLat -= steerInput * 9.5 * dt;
    }

    const latGrip =
      (driftTrigger ? prof.driftGrip : this.isDrifting ? prof.driftGrip * 1.55 : prof.latGrip) *
      this.weatherGrip;
    vLat *= Math.exp(-latGrip * dt);

    // Clamp excessive sideways slide so car stays drivable and fun
    const maxLat = Math.max(8, speedAbs * 0.62);
    vLat = THREE.MathUtils.clamp(vLat, -maxLat, maxLat);

    // Reconstruct world XZ velocity using updated heading
    const nFwdX = Math.sin(this.heading);
    const nFwdZ = Math.cos(this.heading);
    const nRightX = Math.cos(this.heading);
    const nRightZ = -Math.sin(this.heading);

    let newVx = nFwdX * vFwd + nRightX * vLat;
    let newVz = nFwdZ * vFwd + nRightZ * vLat;

    // Apply via cannon-es rigid body velocity & step world
    this.body.velocity.set(newVx, 0, newVz);
    this.world.step(1 / 60, dt, 2);

    // Query spline track surface at updated position
    const sample = this.track.queryNearest(
      new THREE.Vector3(this.body.position.x, this.body.position.y, this.body.position.z)
    );
    this.trackSample = sample;

    // Smooth guardrail sliding collision (ZERO sticking, flipping, or dead stops)
    const maxLatRoad = GUARDRAIL_OFFSET - 1.15;
    if (Math.abs(sample.lateral) > maxLatRoad) {
      const sign = Math.sign(sample.lateral);
      const excess = Math.abs(sample.lateral) - maxLatRoad;
      const pushX = -sample.right.x * sign * excess;
      const pushZ = -sample.right.z * sign * excess;
      this.body.position.x += pushX;
      this.body.position.z += pushZ;

      // Project velocity along guardrail tangent with gentle scrub
      const outwardDot = this.body.velocity.x * sample.right.x * sign + this.body.velocity.z * sample.right.z * sign;
      if (outwardDot > 0) {
        this.body.velocity.x -= sample.right.x * sign * outwardDot * 1.18;
        this.body.velocity.z -= sample.right.z * sign * outwardDot * 1.18;
        // Tiny speed scrub
        this.body.velocity.x *= 0.96;
        this.body.velocity.z *= 0.96;

        // Nudge heading softly back toward track tangent so sliding stays effortless
        const tanYaw = Math.atan2(sample.tan.x, sample.tan.z);
        const angleDiff = normalizeAngle(tanYaw - this.heading);
        if (Math.abs(angleDiff) < Math.PI * 0.65) {
          this.heading += angleDiff * Math.min(1, dt * 4.5);
        }

        if (outwardDot > 1.8 && this.impactCooldown <= 0) {
          this.impactCooldown = 0.14;
          const strength = THREE.MathUtils.clamp(outwardDot / 18, 0.2, 1.0);
          this.lastImpact = {
            strength,
            pos: new THREE.Vector3(
              this.body.position.x + sample.right.x * sign * 0.9,
              sample.roadY + 0.55,
              this.body.position.z + sample.right.z * sign * 0.9
            ),
            normal: sample.right.clone().multiplyScalar(-sign),
          };
        }
      }
    }

    // Curb detection for tactile rumble-strip audio + subtle feedback
    this.onCurb = Math.abs(sample.lateral) > 8.65 && Math.abs(sample.lateral) <= maxLatRoad;

    // Lock Y smoothly to interpolated spline road height (eliminates seam hops)
    this.body.position.y = THREE.MathUtils.lerp(this.body.position.y, sample.roadY, 1 - Math.exp(-28 * dt));
    this.visualPos.set(this.body.position.x, this.body.position.y, this.body.position.z);

    // Final exported kinematics
    this.forwardSpeed = vFwd;
    this.lateralSpeed = vLat;
    this.speedMs = Math.hypot(this.body.velocity.x, this.body.velocity.z);
    this.speedKmh = this.speedMs * 3.6;
    if (this.speedKmh > this.topSpeedKmh) this.topSpeedKmh = this.speedKmh;

    const rawDrift = THREE.MathUtils.clamp((Math.abs(vLat) - 2.4) / 11.0, 0, 1);
    this.driftAmount = THREE.MathUtils.lerp(this.driftAmount, speedKmhNow > 30 ? rawDrift : 0, 1 - Math.exp(-10 * dt));

    // Suspension pitch (squat on accel / NOS, dive on brake) & lateral roll
    const targetPitch = THREE.MathUtils.clamp(-accel * 0.0022, -0.045, 0.055);
    const targetRoll = THREE.MathUtils.clamp(-this.yawRate * (this.speedMs * 0.0014), -0.085, 0.085);
    this.pitch = THREE.MathUtils.lerp(this.pitch, targetPitch, 1 - Math.exp(-10 * dt));
    this.roll = THREE.MathUtils.lerp(this.roll, targetRoll, 1 - Math.exp(-10 * dt));

    // 6-speed automatic gearbox + RPM bar calculation
    let gear = 1;
    for (let g = 1; g <= 6; g++) {
      if (this.speedKmh >= GEAR_SPEEDS_KMH[g - 1]) gear = g;
    }
    this.gear = gear;
    const gMin = GEAR_SPEEDS_KMH[gear - 1];
    const gMax = GEAR_SPEEDS_KMH[gear];
    const targetRpm = THREE.MathUtils.clamp((this.speedKmh - gMin) / (gMax - gMin), 0.14, 1.0);
    this.rpmNorm = THREE.MathUtils.lerp(this.rpmNorm, throttle || this.isNosActive ? targetRpm : targetRpm * 0.72, 1 - Math.exp(-9 * dt));

    // Update road surface orientation quaternion (slope + banking + heading)
    this._syncOrientation();

    // Update lap & race timer
    if (this.hasStarted) {
      const dtMs = dt * 1000;
      this.raceTime += dtMs;
      this.currentLapMs += dtMs;
    }

    const t = sample.t;
    if (t > 0.4 && t < 0.65) {
      this.passedHalfway = true;
    }
    if (this.lastT > 0.85 && t < 0.15 && this.passedHalfway) {
      if (this.bestLapMs === null || this.currentLapMs < this.bestLapMs) {
        this.bestLapMs = this.currentLapMs;
      }
      this.currentLapMs = 0;
      this.lap += 1;
      this.passedHalfway = false;
      this.lapCompletedFlag = true;
    }
    this.lastT = t;
  }

  _syncOrientation() {
    const up = this.trackSample ? this.trackSample.up : new THREE.Vector3(0, 1, 0);
    const flatFwd = new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading));
    // Project forward onto track tangent plane
    const fwd = flatFwd.clone().addScaledVector(up, -flatFwd.dot(up)).normalize();
    const right = new THREE.Vector3().crossVectors(up, fwd).normalize();
    const mat = new THREE.Matrix4().makeBasis(right, up, fwd);
    this.orientation.setFromRotationMatrix(mat);
  }
}

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
