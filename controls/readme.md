# Looking and arms

The body of the bones page, belly up, in the world with the obstacles.
The mouse bends the spine and the neck.
The head carries the camera.
The two mouse buttons are the two arms.
The legs are relaxed.

## Bars

Every bar has a favorite angle and a strength.
The strength is the same at any distance from the favorite angle.
It fades only in the last 4 mm of the length of the bar, so the bar stops without overshooting.

A bar does one of three things:
- keep the favorite angle;
- change the favorite angle over time;
- relax: the strength fades and the favorite angle follows the real angle.

The mouse changes the favorite angles of the spine.
The spine relaxes when the mouse is still for half a second.

The favorite angle never gets far from the real angle: when the ground stops the spine, the rest of the mouse movement is lost.

## Arms

An arm is open, grab or close.
A tap changes open to grab, or to close when the hand finds nothing to grab.
A tap changes grab and close to open.

Holding the button of an open arm shows the green mark.
The release moves the arm: the favorite angles go from the present shape to a shape with the hand on the mark.
The way passes through a middle shape when the direct way is not free.
The armpit way is for a hand that must pass from the feet side to the head side with the floor in front: elbow out, the hand turns under the armpit, then the arm extends.
A way is judged between its two ends: what the hand touches at the start and at the end does not count.
The favorite angles wait for the real arm.
The arm keeps its shape for 1.5 seconds, then the shoulder relaxes, and 0.2 seconds later the elbow.

The grip is four elastic tendons.
Each tendon goes from a corner of the palm to a point of the ground, 3 cm further out on the diagonal.
A tendon only pulls.
The hand can move and turn a little while it holds.
At every step each tendon moves a small part of the way to where a new grab would put it.
So under a strong pull the hand slides slowly and settles.

Holding the button of an arm in grab or close contracts the arm, then extends the arm.
The strength of an arm in grab falls when the force on the hand comes near the most the hand can hold.
The grab opens at 0.75 times the weight of the body, pulling away or sideways.

## Files

- `body.js`: the bars and the movement from touch to touch.
- `person.js`: from the mouse to the favorite angles of the spine and of the arms.
- `arm.js`: the shape of an arm that puts the hand at a given place.
- `bars.js`, `tree.js`: the bones and the shortest and longest length of each bar.
- `record.js`: the copied state.
