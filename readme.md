# Mountain merchant 5

Zero rules: one limp body on the ground, and only physics.

Play: https://marcoautomation2.github.io/mountain_merchant_5/

You need a desktop browser, a keyboard and a mouse.

- `A` and `D`: left foot and right foot.
- Left and right mouse button: left arm and right arm.
- Hold: the green target goes from the shoulder or hip toward the point you look at. Release: the hand or foot moves there.
- A click on a hand shorter than `tune.click` seconds: grab, or let go.
- Hold the button of a hand that holds the ground: the arm contracts, then extends. Release at any time to stop.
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

A hand that does not hold the ground when the button goes down, and a foot: the target goes out at `tune.sweep` metres per second, at most the length of the limb. The movement starts at the release.
A hand that holds the ground: contract, the hand goes to the shoulder, then extend, toward the point the eyes look at.
The elbow or knee turns to the angle that fits the distance of the target.
While a leg folds, the hip muscles also bring the knee forward and out to its side.
A movement is over when the hand or foot gets less than `tune.gain` metres nearer in `tune.rest` seconds. Then the limb is limp and gravity moves it.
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

## Release

`index.html` holds the release number. Increase it in the script and in the import map at each release: browsers keep files for ten minutes.
