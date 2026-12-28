# Mountain merchant 5

One simulated body, commanded limb by limb. The mouse moves the back and the neck, and the camera is in the head.

Play: https://marcoautomation2.github.io/mountain_merchant_5/

You need a desktop browser, a keyboard and a mouse.

- `A` and `D`: left leg and right leg. Left and right mouse button: left arm and right arm.
- `S`: body mode, relax -> composed -> careful -> relax. He starts standing, in composed.
- Tap: shorter than `tune.click` seconds. Press: longer.
- `V` side view, `C` view from behind, `T` slow motion, `R` start again, `G` fall from a T pose, `P` copy the state.

## What is in it

- Bones, joints with limits, two tendons in each thigh, weight.
- The hip turns the thigh inward at most 10 degrees: with the knees together, the feet can not go far apart.
- The leg muscles fold the knee to 120 degrees at most: the heel stays about 30 cm from the butt.
  Past 120 degrees the calf presses on the thigh and pushes back: only the weight of the body folds the knee more.
- Friction: more on palms and shoes, less on cloth.
- Each joint loses energy when it turns.
- Solids that can not pass through each other. The time goes from touch to touch.

## Limbs

Each limb is 'open', 'grab' or 'close'.
A tap on a limb in grab or close makes it open. A tap on an open limb makes it grab when there is ground near the palm or the sole, else close.
The 'load' of a grab is the force on it, without the part that pushes against the ground. When the load is more than `tune.most` times the weight of the body, the grab becomes close.
A foot grabs only with the sole, on ground less steep than `tune.steep` (the cosine of about 40 degrees).
Grabs hold: they resist the opening of a contact. Their strength is `tune.hold` newtons for a hand and `tune.glue` for a foot.
A grab closes a gap at most at `tune.snug` metres per second: a hand with the strength of its fingers, a sole with at most `tune.tug` newtons.
The strongest pull of an arm, `tune.arm`, and of a leg, `tune.tow`, is less than the load that ends a grab. For a leg this holds also for the sideways part of a push.

Press on an open limb: the green mark moves along the aim line, `tune.sweep` metres per second for a hand, `tune.stride` for a foot. The movement starts at the release.
The aim line is the line of sight moved to the side: by `size.shoulderSide` for an arm, by `size.hipSide` for a leg.
The mark of a foot starts `tune.behind` metres behind the foot.
A step on the ground comes down from above: the foot stays higher than the target by `tune.arc` times the distance that is left, at most `tune.lift`. The step ends when the sole touches.
A foot that carries weight leaves the ground when the balance point is above the other foot, or after `tune.shift` seconds.
Every movement of an open hand has two parts. First the lift: the elbow goes up and away from the hand, so the arm slides out from where it is, and after `tune.trail` seconds the hand comes up in front of its shoulder. Then the hand goes straight to the target. So a hand arrives over the legs: no code knows where the legs are.
A limb that ends its movement near the ground settles in the position of a grab, without holding.

Press on a limb in grab or close: the limb contracts, then extends. Release stops it there.
An arm in grab extends away from the ground and away from the shoulder. An arm in close extends along the look.
A leg in close folds hip and knee, the knee toward its side of the chest.

## Looking

`want` is the direction asked by the mouse, from the hips. The neck takes the first part, up to `tune.easy` of its reach, then the back. The joints share it, and each one has a largest force.
When the head can not go where `want` asks, that part of the mouse movement is lost.
The camera is always the head.
With a look more than `tune.crouch` radians down or up, the belly muscles bend or open the hips to an angle that grows with the look: `tune.crunch`.
Their strength is what the leg can bear: at most `tune.abs` newton metres when the foot holds, at most `tune.carry` times the weight of the leg when the foot is free. So a look never lifts a free leg.
Deep in the bend, the hip resists as a stretched muscle: `tune.rump` newton metres per radian after `tune.loose`.

## Body modes

Relax: a limb is limp after its movement. The arm relaxes shoulder first, then elbow; the leg knee first, then hip: `tune.ease`. A grab keeps holding. The back is limp when, for `tune.idle` seconds, there is no mouse movement, no button is down and no limb moves.
Composed: the legs keep their angles, the arms are limp. A foot with its sole on the ground grabs. A press on a foot in grab, with the look less than `tune.crouch` from straight ahead, makes it open and aims.
Careful: legs, arms and back keep their position. Nothing grabs or lets go by itself.
A limb that keeps its position resists like dry friction: up to `tune.keep` newton metres, and with more it moves and stays there.

## Standing

Legs with the sole on the ground carry the weight. The legs push so that the centre of the weight goes above the feet. The push stays inside the soles, `tune.sole`. `tune.steady` says how strongly it corrects the point where the body would come to rest.
While a foot is aimed or in the air, the weight goes above the other foot. The leg that stands bends as much as the moving foot needs.
When one leg is shorter, the hips lean to its side: `tune.tilt`.
This stops when the weight is more than `tune.over` metres away from the feet: he falls.

## What is not in it

No walk cycle, no poses, no search. No automatic step to save him from a fall.

## Files

- `vec.js` vectors, and sine and exponential with the same digits on every machine.
- `soup.js` triangles of the ground. `field.js` the ground.
- `tree.js` the jointed body. `contact.js` distances between solids.
- `system.js` the closest allowed movement.
- `body.js` pulls, contacts, limits, time from touch to touch.
- `record.js` copy and replay of the state. `view.js` the drawing. `game.js` input.

## Release

`index.html` holds the release number. Increase it in the script and in the import map at each release: browsers keep files for ten minutes.
