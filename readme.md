# Mountain merchant 5

One body on the ground: physics, leg muscles that keep the body up, and a back that follows the eyes.

Play: https://marcoautomation2.github.io/mountain_merchant_5/

You need a desktop browser, a keyboard and a mouse.

- `A` and `D`: left foot and right foot.
- Left and right mouse button: left arm and right arm.
- Hold: the green target goes from the shoulder or hip toward the point you look at. Release: the hand or foot moves there.
- A press shorter than `tune.click` seconds: the hand or foot grabs, or lets go.
- Hold the button of a hand that holds the ground: the arm contracts, then extends. Release at any time to stop.
- Hold the key of a foot that holds the ground: the leg folds, then extends. Both together: squat, then stand up.
- To walk: tap to free a foot, hold and release to move it, tap to grab.
- To crawl: put a hand forward, click to grab, hold until the arm is contracted, click to let go.
- `V` side view, `C` view from behind, `T` slow motion, `R` start again, `G` fall from a T pose, `P` copy the state.

## What is in it

- Bones, joints with limits, two tendons in each thigh, weight.
- The hip turns the thigh inward at most 10 degrees: with the knees together, the feet can not go far apart.
- The leg muscles fold the knee to 120 degrees at most: the heel stays about 30 cm from the butt.
  Past 120 degrees the calf presses on the thigh and pushes back: only the weight of the body folds the knee more.
- Friction: more on palms and shoes, less on cloth.
- Each joint loses energy when it turns.
- Solids that can not pass through each other. The time goes from touch to touch.

## What a key does

A hand or foot that does not hold the ground when the button goes down: the target goes out at `tune.sweep` metres per second, at most the length of the limb. The movement starts at the release.
A hand that holds the ground: contract, the hand goes to the shoulder, then extend, toward the point the eyes look at.
When the eyes look at a point nearer to the hip than `tune.far[0]` metres, the target of a foot is on the ground, at most as far as a step can reach with the hip at `tune.stoop` metres.
When that point is farther than `tune.far[1]` metres, the target is on the line from the hip to that point, at the length of the leg. Between the two distances the target goes smoothly from the first to the second.
The foot turns to the direction of the eyes at the release, and its sole to the slope of the ground.
A foot first goes to a point above the middle of the way, on the side of the hip: the knee goes up. Then the foot goes to the target.
The elbow or knee turns to the angle that fits the distance of the target.
While a leg folds, the hip muscles also bring the knee forward and a little out. With the hip near the ground the knee can not go into the ground, so it goes out to its side.
A movement is over when the hand or foot is near the target, or gets less than `tune.gain` metres nearer in `tune.rest` seconds. Then the limb settles.
To settle: the hand or foot goes to the nearest ground within `tune.close` metres and turns the palm or sole to that ground, as a grab does, with `tune.soft` of the force, growing in `tune.gentle` seconds.
A limb that settles does not hold: it slides when the body pulls it, and it is limp when it is more than `tune.stray` metres away.
With no ground near, the limb is limp and gravity moves it. It settles when it meets the ground.
The pull has a largest force. A muscle only turns a joint, so the body gets the reaction. So a hand that grabs moves the body.
Each movement of a hand or of a free foot gets at most `tune.energy` joules.
Closing the hand and turning the palm give some more.

## Legs

The muscles of a leg keep the distance from hip to ankle, except while the foot moves to a target.
Their strength depends on the height of the lower shoulder: zero below `tune.high[0]` metres from the ground, full above `tune.high[1]`. A leg that folds or extends because of its key has full strength.
The key of a foot that holds makes the distance shorter, down to `tune.low` metres, then longer, up to `tune.tall` metres.
The leg starts to get longer when, for `tune.turn` seconds, the hip gets no nearer to the foot and the weight gets no nearer to the point above the feet.
The hips lean forward by `tune.lean` times the angle of the knees, so in a deep squat the knees are near the chest.
A load larger than `tune.push` newtons changes the distance, and the leg keeps the new one.
The legs push so that the centre of the weight goes above the middle of the feet, and they keep the pelvis upright.
While a key is held to aim a foot, the weight goes above the other foot.
The push is one force for the whole body. `tune.steady` says how strongly it corrects the point where the body would come to rest. The point on the ground where this force acts stays inside the soles, `tune.sole`, and between the feet. The feet share the force by their distance from that point.
What this can not correct, a foot that holds corrects with the grip of its sole.
This stops when the weight is more than `tune.over` metres away from the feet: he is falling, or lying.
The legs share the weight of the body, so the length of a leg does not shrink under the weight.
A foot does this only as much as its sole is flat on the ground.
The leg that stands bends as much as the moving foot needs to reach its target.
The hips turn to the direction of the feet and of the moving foot.

## Back and neck

Six joints in the back and two in the neck. Each one turns a little.
The rotation from the hips to the eyes is one rotation. The joints share it, each in proportion to how far it can turn in that direction.
The head can roll around the direction of the eyes, to the roll that asks the least from the joints.
The eyes stay within `tune.eyes` radians of the direction of the head. `tune.drag` says how fast they come back.
Each joint is a spring to its share: `tune.spine` in the back, at most `tune.strain` newton metres, and `tune.neck`, at most `tune.pull`, in the neck. Each joint also carries the weight of the part of the body above it.
When the legs do not carry the body, the hips hold the legs against the back with `tune.brace` of the force of the back, so the weight of the legs keeps the hips down. `tune.hip` is the stiffness of that hold.
The ankle has a weak spring, `tune.tone`, to its middle position.

## Grab

The wrist turns the palm to the nearest ground within `tune.close` metres.
Each point of the palm side nearer than `tune.fingers` metres pulls toward the ground. All the points of one hand share `tune.hold` newtons.
The hand slides or comes off when the load is larger.
A foot does the same with its sole and `tune.glue` newtons.

## What is not in it

No automatic step, no relaxed pose, score or search, and no automatic turn of the hips to follow the eyes.

## Files

- `vec.js` vectors, and sine and exponential with the same digits on every machine.
- `soup.js` triangles of the ground. `field.js` the ground.
- `tree.js` the jointed body. `contact.js` distances between solids.
- `system.js` the closest allowed movement.
- `body.js` pulls, contacts, limits, time from touch to touch.
- `record.js` copy and replay of the state. `view.js` the drawing. `game.js` input.

## Release

`index.html` holds the release number. Increase it in the script and in the import map at each release: browsers keep files for ten minutes.
