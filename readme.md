# Mountain merchant 5

Zero rules: one limp body on the ground, and only physics.

Play: https://marcoautomation2.github.io/mountain_merchant_5/

You need a desktop browser, a keyboard and a mouse.

- `A` and `D`: left foot and right foot.
- Left and right mouse button: left arm and right arm.
- Hold: the limb contracts, then extends to where you look. Release at any time to stop.
- A click on a hand shorter than `tune.click` seconds: grab, or let go.
- To crawl: hold until the arm is extended, click to grab, hold until the arm is contracted, click to let go.
- `V` side view, `C` view from behind, `T` slow motion, `R` start again, `G` fall from a T pose, `P` copy the state.

## What is in it

- Bones, joints with limits, two tendons in each thigh, weight.
- Friction: more on palms and shoes, less on cloth.
- Each joint loses energy when it turns.
- Solids that can not pass through each other. The time goes from touch to touch.

## What a key does

Contract: the elbow or knee folds, and the hand goes to the shoulder, or the foot to a point in front of the hip.
Extend: the hand or foot goes from the shoulder or hip toward the point the eyes look at, at most the length of the limb.
A part is over when the hand or foot gets less than `tune.gain` metres nearer in `tune.rest` seconds.
After both parts, or when the key is released, the limb is limp and gravity moves it.
The pull has a largest force. A muscle only turns a joint, so the body gets the reaction. So a hand that grabs moves the body.
Each key gives at most `tune.energy` joules.
Closing the hand and turning the palm give some more.

## Grab

The wrist turns the palm to the nearest ground within `tune.close` metres.
Each point of the palm side nearer than `tune.fingers` metres pulls toward the ground. All the points of one hand share `tune.hold` newtons.
The hand slides or comes off when the load is larger.

## What is not in it

No posture, balance, relaxed pose, score, search, and no movement of the head to follow the eyes.

## Files

- `vec.js` vectors, and sine and exponential with the same digits on every machine.
- `soup.js` triangles of the ground. `field.js` the ground.
- `tree.js` the jointed body. `contact.js` distances between solids.
- `system.js` the closest allowed movement.
- `body.js` pulls, contacts, limits, time from touch to touch.
- `record.js` copy and replay of the state. `view.js` the drawing. `game.js` input.
