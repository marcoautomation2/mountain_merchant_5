# Bones and controls

The body of the `bones` page, commanded with the mouse and four buttons, in the world of version 2.

Play: https://marcoautomation2.github.io/mountain_merchant_5/controls/

- `A` and `D`: left leg and right leg. Left and right mouse button: left arm and right arm.
- Every limb is open, grab or close. A tap changes the mode. A press moves the limb.
- `V` side view, `C` view from behind, `T` slow motion, `R` start again, `P` copy the state.

`person.js` turns the commands into one pose of the whole body for every frame.
`pose.js` finds that pose: the grabs stay where they are, the weight goes where the balance needs it, the head looks where the mouse asks.
`body.js` moves the bones to that pose with bars that grow and shrink.
`strands.js` moves the ropes. A held rope only limits how far the hand goes from the ends of the rope.
